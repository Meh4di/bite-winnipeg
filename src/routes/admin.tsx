import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Check, ExternalLink, FileText, MapPin, Phone, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import type { Database } from "@/integrations/supabase/types";

export const Route = createFileRoute("/admin")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id);
    if (!roles?.some((r) => r.role === "admin")) throw redirect({ to: "/" });
  },
  head: () => ({ meta: [{ title: "Bity admin" }, { name: "robots", content: "noindex" }] }),
  component: Admin,
});

const CHECKS = [
  "Find the restaurant on Google Maps. Does the name and address match?",
  "Call the phone number on Google Maps (not the one they typed). Ask for the person who applied.",
  "Do the documents match the business name and address?",
  "If they gave a business number, look it up in the Manitoba Companies Office registry.",
  "Is anyone else already verified for this restaurant on Bity?",
];

function Admin() {
  const qc = useQueryClient();
  const [show, setShow] = useState<"pending" | "all">("pending");
  const queue = useQuery({
    queryKey: ["verification-queue"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("verification_queue");
      if (error) throw error;
      return data ?? [];
    },
  });
  const list = (queue.data ?? []).filter((v) => show === "all" || v.status === "pending");
  const pending = (queue.data ?? []).filter((v) => v.status === "pending").length;

  return (
    <div className="mx-auto max-w-[430px] px-5 pb-16 pt-[max(env(safe-area-inset-top),1.25rem)] animate-screen">
      <Link
        to="/profile"
        className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground"
      >
        <ArrowLeft className="size-4" /> Back
      </Link>
      <h1 className="mt-3 text-3xl font-extrabold">Business verification</h1>
      <p className="text-sm text-muted-foreground">
        {pending} waiting. Approve only when you're sure the person runs the restaurant.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-1 rounded-2xl bg-secondary p-1">
        {(["pending", "all"] as const).map((k) => (
          <button
            key={k}
            onClick={() => setShow(k)}
            className={`h-10 rounded-xl text-sm font-bold ${show === k ? "bg-card shadow-card" : "text-muted-foreground"}`}
          >
            {k === "pending" ? `Waiting (${pending})` : "All"}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-4">
        {queue.isLoading && <div className="h-60 animate-pulse rounded-3xl bg-secondary" />}
        {queue.error && (
          <p className="text-sm text-destructive">{(queue.error as Error).message}</p>
        )}
        {!queue.isLoading && list.length === 0 && (
          <p className="rounded-3xl bg-card p-6 text-center text-sm text-muted-foreground shadow-card">
            Nothing to review. 🎉
          </p>
        )}
        {list.map((v) => (
          <Application
            key={v.id}
            v={v}
            onDone={() => qc.invalidateQueries({ queryKey: ["verification-queue"] })}
          />
        ))}
      </div>
      <TopRequests />
      <EventQueue />
      <MapPinFinder />
      <ListingReports />
      <DemoCleanup />
    </div>
  );
}

/** One-time helper: finds map pins for listings from their street address (OpenStreetMap). */
function MapPinFinder() {
  const qc = useQueryClient();
  const missing = useQuery({
    queryKey: ["missing-pins"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("restaurants")
        .select("id, name, address")
        .eq("is_active", true)
        .is("lat", null)
        .not("address", "is", null)
        .order("name");
      if (error) throw error;
      return data;
    },
  });
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);
  const [failed, setFailed] = useState<string[]>([]);

  const run = async () => {
    const list = missing.data ?? [];
    setRunning(true);
    setDone(0);
    setFailed([]);
    for (const r of list) {
      // OpenStreetMap asks for at most one lookup per second.
      await new Promise((res) => setTimeout(res, 1100));
      const street = (r.address ?? "")
        .replace(/,\s*(Unit|Suite)\s+[^,]+/gi, "")
        .replace(/,\s*Concourse Level/gi, "")
        .replace(/,\s*Winnipeg(,\s*MB)?\s*$/i, "");
      try {
        const url =
          "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=ca&bounded=1" +
          "&viewbox=-97.45,50.05,-96.85,49.70&q=" +
          encodeURIComponent(`${street}, Winnipeg, Manitoba`);
        const res = await fetch(url, { headers: { Accept: "application/json" } });
        const hits = (await res.json()) as { lat: string; lon: string }[];
        const hit = hits[0];
        if (!hit) throw new Error("not found");
        const { error } = await supabase.rpc("admin_set_location", {
          p_restaurant_id: r.id,
          p_lat: Number(hit.lat),
          p_lng: Number(hit.lon),
        });
        if (error) throw error;
      } catch {
        setFailed((f) => [...f, r.name]);
      }
      setDone((n) => n + 1);
    }
    setRunning(false);
    qc.invalidateQueries({ queryKey: ["missing-pins"] });
    qc.invalidateQueries({ queryKey: ["restaurants"] });
    toast.success("Map pins updated");
  };

  const total = missing.data?.length ?? 0;
  return (
    <section className="mt-10">
      <h2 className="text-2xl font-extrabold">Map pins</h2>
      <p className="text-sm text-muted-foreground">
        {total
          ? `${total} spots have an address but no pin on the map yet.`
          : "Every listed spot is on the map. 🗺️"}
      </p>
      {total > 0 && (
        <Button className="mt-3 w-full rounded-2xl" size="lg" disabled={running} onClick={run}>
          {running ? `Finding pins… ${done} of ${total}` : `Find map pins for ${total} spots`}
        </Button>
      )}
      {failed.length > 0 && (
        <p className="mt-2 rounded-2xl bg-secondary p-3 text-xs">
          Couldn't find: {failed.join(", ")}. Owners can drop their pin when they claim the spot.
        </p>
      )}
      <p className="mt-2 text-[11px] text-muted-foreground">
        Locations from OpenStreetMap. Takes about a second per spot.
      </p>
    </section>
  );
}

function DemoCleanup() {
  const qc = useQueryClient();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ removed: string; how_many: number }[] | null>(null);
  const run = async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc("admin_remove_demo_data");
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setDone(data ?? []);
    setTyped("");
    qc.invalidateQueries();
    toast.success("Demo data removed");
  };
  return (
    <section className="mt-10 rounded-3xl border-2 border-destructive/40 p-5">
      <h2 className="text-2xl font-extrabold">Launch cleanup</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Removes the made-up sample restaurants, sample events, demo people and everything attached
        to them (their deals, crews, tables, posts and orders). Real listings and real people are
        kept. This can't be undone.
      </p>
      {done ? (
        <ul className="mt-3 space-y-1 text-sm">
          {done.map((d) => (
            <li key={d.removed}>
              <b>{d.how_many}</b> {d.removed}
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-3 flex gap-2">
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Type REMOVE to confirm"
            className="h-11 min-w-0 flex-1 rounded-2xl border bg-card px-3 text-sm"
          />
          <Button variant="destructive" disabled={typed !== "REMOVE" || busy} onClick={run}>
            {busy ? "Removing…" : "Remove demo data"}
          </Button>
        </div>
      )}
    </section>
  );
}

function TopRequests() {
  const q = useQuery({
    queryKey: ["top-requests"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_top_requests");
      if (error) throw error;
      return data ?? [];
    },
  });
  return (
    <section className="mt-10">
      <h2 className="text-2xl font-extrabold">Who to pitch next</h2>
      <p className="text-sm text-muted-foreground">
        Spots customers asked to join Bity. Walk in and tell them how many people asked.
      </p>
      <div className="mt-3 space-y-2">
        {q.data?.length === 0 && (
          <p className="rounded-3xl bg-card p-5 text-center text-sm text-muted-foreground shadow-card">
            No requests yet. They show up when customers tap "Get them on Bity".
          </p>
        )}
        {q.data?.map((r) => (
          <Link
            key={r.restaurant_id}
            to="/r/$slug"
            params={{ slug: r.slug }}
            className="flex items-center gap-3 rounded-3xl bg-card p-3.5 shadow-card"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary text-lg font-extrabold text-primary-foreground">
              {r.requests}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-bold">{r.name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {r.address ?? r.neighbourhood} · last ask{" "}
                {new Date(r.last_request).toLocaleDateString("en-CA", {
                  month: "short",
                  day: "numeric",
                })}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function EventQueue() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["event-queue"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_event_queue");
      if (error) throw error;
      return data ?? [];
    },
  });
  const review = async (id: string, approve: boolean) => {
    const note = approve
      ? null
      : window.prompt("Reason (shown to the person who posted it)?") || null;
    const { error } = await supabase.rpc("review_event", {
      p_event_id: id,
      p_approve: approve,
      ...(note ? { p_note: note } : {}),
    });
    if (error) return void toast.error(error.message);
    toast.success(approve ? "Event is live" : "Event rejected");
    qc.invalidateQueries({ queryKey: ["event-queue"] });
    qc.invalidateQueries({ queryKey: ["events"] });
  };
  return (
    <section className="mt-10">
      <h2 className="text-2xl font-extrabold">Events to review</h2>
      <p className="text-sm text-muted-foreground">
        Community events wait here. Approve only real, public events; check the link or venue if
        unsure.
      </p>
      <div className="mt-3 space-y-3">
        {q.data?.length === 0 && (
          <p className="rounded-3xl bg-card p-5 text-center text-sm text-muted-foreground shadow-card">
            Nothing waiting. 👍
          </p>
        )}
        {q.data?.map((e) => (
          <article key={e.id} className="rounded-3xl bg-card p-4 shadow-card">
            <Link to="/events/$id" params={{ id: e.id }} className="font-extrabold">
              {e.title}
            </Link>
            <p className="text-sm text-muted-foreground">
              {e.category} · {e.venue_name} ·{" "}
              {new Date(e.starts_at).toLocaleString("en-CA", {
                weekday: "short",
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}
            </p>
            {e.description && (
              <p className="mt-2 line-clamp-3 rounded-xl bg-secondary p-2 text-sm">
                {e.description}
              </p>
            )}
            {e.link_url && (
              <a
                href={e.link_url}
                target="_blank"
                rel="noreferrer"
                className="mt-1 block truncate text-xs font-semibold text-primary"
              >
                {e.link_url}
              </a>
            )}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                className="rounded-2xl shadow-none"
                onClick={() => review(e.id, false)}
              >
                Reject
              </Button>
              <Button className="rounded-2xl" onClick={() => review(e.id, true)}>
                Approve
              </Button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function ListingReports() {
  const qc = useQueryClient();
  const reports = useQuery({
    queryKey: ["listing-reports"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_listing_reports");
      if (error) throw error;
      return data ?? [];
    },
  });
  const resolve = async (id: string, hide: boolean) => {
    const { error } = await supabase.rpc("admin_resolve_listing", {
      p_restaurant_id: id,
      p_hide: hide,
    });
    if (error) return void toast.error(error.message);
    toast.success(hide ? "Listing hidden" : "Marked as fine");
    qc.invalidateQueries({ queryKey: ["listing-reports"] });
  };
  return (
    <section className="mt-10">
      <h2 className="text-2xl font-extrabold">Listing reports</h2>
      <p className="text-sm text-muted-foreground">
        People telling us a spot closed or its details are wrong.
      </p>
      <div className="mt-3 space-y-3">
        {reports.data?.length === 0 && (
          <p className="rounded-3xl bg-card p-5 text-center text-sm text-muted-foreground shadow-card">
            No reports. 👍
          </p>
        )}
        {reports.data?.map((r) => (
          <article key={r.restaurant_id} className="rounded-3xl bg-card p-4 shadow-card">
            <div className="flex items-start justify-between gap-2">
              <Link to="/r/$slug" params={{ slug: r.restaurant_slug }} className="font-extrabold">
                {r.restaurant_name}
              </Link>
              <span className="shrink-0 text-xs font-bold text-muted-foreground">
                {r.reports} report{r.reports === 1 ? "" : "s"}
                {r.closed_reports ? ` · ${r.closed_reports} say closed` : ""}
              </span>
            </div>
            {r.notes.slice(0, 3).map((n, i) => (
              <p key={i} className="mt-2 rounded-xl bg-secondary p-2 text-sm">
                “{n}”
              </p>
            ))}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                className="rounded-2xl shadow-none"
                onClick={() => resolve(r.restaurant_id, false)}
              >
                It's fine
              </Button>
              <Button
                variant="destructive"
                className="rounded-2xl"
                onClick={() => resolve(r.restaurant_id, true)}
              >
                Hide listing
              </Button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

type Row = Database["public"]["Functions"]["verification_queue"]["Returns"][number];

function Application({ v, onDone }: { v: Row; onDone: () => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState<boolean[]>(CHECKS.map(() => false));
  const allChecked = checked.every(Boolean);
  const maps = `https://www.google.com/maps/search/${encodeURIComponent(`${v.restaurant_name} ${v.restaurant_address ?? ""} Winnipeg`)}`;

  const openDoc = async (path: string) => {
    const { data, error } = await supabase.storage
      .from("verification-docs")
      .createSignedUrl(path, 300);
    if (error || !data) return void toast.error("Couldn't open the file");
    window.open(data.signedUrl, "_blank", "noopener");
  };

  const review = async (approve: boolean) => {
    setBusy(true);
    const { error } = await supabase.rpc("review_verification", {
      p_id: v.id,
      p_approve: approve,
      p_note: note,
    });
    setBusy(false);
    if (error) return void toast.error(error.message);
    toast.success(approve ? `${v.restaurant_name} is live` : "Sent back with your note");
    onDone();
  };

  const rows: [string, string | null][] = [
    ["Legal name", v.legal_name],
    ["Applicant", `${v.contact_name} (${v.contact_role})`],
    ["Account email", v.owner_email],
    ["Phone they gave", v.business_phone],
    ["Phone on their page", v.restaurant_phone],
    ["Business email", v.business_email],
    ["Website", v.website],
    ["Business number", v.business_number],
    ["Permit number", v.permit_number],
  ];

  return (
    <article className="rounded-3xl bg-card p-4 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xl font-extrabold">
            {v.restaurant_name}
            {v.kind === "claim" && (
              <span className="ml-2 rounded-full bg-primary-soft px-2 py-0.5 align-middle text-[11px] font-bold text-primary">
                CLAIM
              </span>
            )}
          </p>
          <p className="text-sm text-muted-foreground">{v.restaurant_address ?? "No address"}</p>
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-bold ${
            v.status === "pending"
              ? "bg-amber-500/15 text-amber-600"
              : v.status === "approved"
                ? "bg-success/15 text-success"
                : "bg-destructive/15 text-destructive"
          }`}
        >
          {v.status}
        </span>
      </div>
      <dl className="mt-3 divide-y text-sm">
        {rows
          .filter(([, val]) => val)
          .map(([k, val]) => (
            <div key={k} className="flex justify-between gap-3 py-1.5">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="text-right font-semibold break-all">{val}</dd>
            </div>
          ))}
      </dl>
      <div className="mt-3 flex flex-wrap gap-2">
        <a
          href={maps}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-secondary px-3 text-sm font-semibold"
        >
          <MapPin className="size-4" /> Google Maps
        </a>
        <a
          href={`tel:${v.business_phone}`}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-secondary px-3 text-sm font-semibold"
        >
          <Phone className="size-4" /> Call
        </a>
        <Link
          to="/r/$slug"
          params={{ slug: v.restaurant_slug }}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-secondary px-3 text-sm font-semibold"
        >
          <ExternalLink className="size-4" /> Their page
        </Link>
        {v.doc_paths.map((p, i) => (
          <button
            key={p}
            onClick={() => openDoc(p)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary-soft px-3 text-sm font-semibold text-primary"
          >
            <FileText className="size-4" /> Doc {i + 1}
          </button>
        ))}
      </div>

      {v.status === "pending" ? (
        <>
          <ul className="mt-4 space-y-2">
            {CHECKS.map((c, i) => (
              <li key={c}>
                <label className="flex items-start gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 accent-[var(--primary)]"
                    checked={checked[i]}
                    onChange={(e) =>
                      setChecked((all) => all.map((x, j) => (j === i ? e.target.checked : x)))
                    }
                  />
                  {c}
                </label>
              </li>
            ))}
          </ul>
          <textarea
            className="mt-3 min-h-20 w-full rounded-2xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
            placeholder="Note (required to reject; the owner sees it)"
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              className="rounded-2xl shadow-none"
              disabled={busy}
              onClick={() => review(false)}
            >
              <X className="size-4" /> Reject
            </Button>
            <Button
              className="rounded-2xl"
              disabled={busy || !allChecked}
              onClick={() => review(true)}
            >
              <Check className="size-4" /> Approve
            </Button>
          </div>
          {!allChecked && (
            <p className="mt-2 text-center text-xs text-muted-foreground">
              Tick every check to approve.
            </p>
          )}
        </>
      ) : (
        v.admin_note && (
          <p className="mt-3 rounded-2xl bg-secondary p-3 text-sm">Note: {v.admin_note}</p>
        )
      )}
    </article>
  );
}
