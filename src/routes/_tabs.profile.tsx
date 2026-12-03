import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, LogOut, ShieldCheck, Store } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { emojiFor } from "@/lib/bite";
import { OrderHistory } from "@/components/bite/OrderHistory";
import { SocialSettings } from "@/components/bite/Social";
import { useEffect, useState } from "react";
import { Moon, Snowflake, Sun, SunMoon, Trophy, Footprints, Dices } from "lucide-react";
import { getVortexPreview, setVortexPreview, useTheme, type ThemeChoice } from "@/lib/theme";

export const Route = createFileRoute("/_tabs/profile")({
  head: () => ({
    meta: [
      { title: "Profile — Bity" },
      { name: "description", content: "Your Bity profile and followed Winnipeg restaurants." },
      { property: "og:title", content: "Profile — Bity" },
      { property: "og:description", content: "Your Bity profile." },
    ],
  }),
  component: Profile,
});

function Profile() {
  const { user, role, loading } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const profile = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("*").eq("id", user!.id).maybeSingle();
      return data;
    },
  });
  const follows = useQuery({
    queryKey: ["follows", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("follows")
        .select("restaurant_id, restaurants(slug, name, category, neighbourhood, logo_url)")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const isAdmin = useQuery({
    queryKey: ["is-admin", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.rpc("is_admin");
      return !!data;
    },
  });

  if (!loading && !user) {
    return (
      <div className="flex min-h-[80vh] flex-col items-center justify-center px-8 text-center animate-screen">
        <div className="text-6xl">🍩</div>
        <h1 className="mt-4 text-3xl font-extrabold">Join Bity</h1>
        <p className="mt-2 text-muted-foreground">
          Follow your favourite spots and start collecting stamps.
        </p>
        <Button asChild size="xl" className="mt-6 w-full">
          <Link to="/auth">Sign in or create account</Link>
        </Button>
        <div className="w-full text-left">
          <Settings />
        </div>
      </div>
    );
  }

  const name = profile.data?.full_name ?? user?.email ?? "";
  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  return (
    <div className="animate-screen px-5 pt-[max(env(safe-area-inset-top),1.5rem)]">
      <div className="flex flex-col items-center rounded-3xl bg-card p-6 text-center shadow-card">
        {profile.data?.avatar_url ? (
          <img src={profile.data.avatar_url} alt="" className="size-24 rounded-full object-cover" />
        ) : (
          <div className="grid size-24 place-items-center rounded-full bg-warm font-display text-4xl font-extrabold text-primary-foreground">
            {name.charAt(0).toUpperCase()}
          </div>
        )}
        <h1 className="mt-3 text-2xl font-extrabold">{name}</h1>
        <p className="text-sm text-muted-foreground">{user?.email}</p>
        <span className="mt-2 rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary">
          {role === "restaurant_owner" ? "Restaurant owner" : "Foodie"}
        </span>
      </div>

      <Link
        to="/passport"
        className="mt-4 flex items-center gap-3 rounded-2xl bg-gradient-to-br from-primary to-[oklch(0.45_0.2_28)] p-4 text-primary-foreground shadow-pop active:scale-[0.98]"
      >
        <span className="text-3xl">🍁</span>
        <span className="flex-1">
          <span className="block font-extrabold">My Passport</span>
          <span className="block text-xs opacity-90">Stamps, rewards, badges and crawls</span>
        </span>
        <ChevronRight className="size-5" />
      </Link>

      {role === "restaurant_owner" && (
        <Link
          to="/owner"
          className="mt-4 flex h-16 items-center gap-3 rounded-2xl bg-card px-4 shadow-card active:scale-[0.98]"
        >
          <Store className="size-5 text-primary" />
          <span className="flex-1 font-semibold">Restaurant dashboard</span>
          <ChevronRight className="size-5 text-muted-foreground" />
        </Link>
      )}

      {isAdmin.data && (
        <Link
          to="/admin"
          className="mt-4 flex h-16 items-center gap-3 rounded-2xl bg-foreground px-4 text-background shadow-card active:scale-[0.98]"
        >
          <ShieldCheck className="size-5 text-primary" />
          <span className="flex-1 font-semibold">Admin: verify businesses</span>
          <ChevronRight className="size-5 opacity-60" />
        </Link>
      )}

      {user && <OrderHistory />}
      <h2 className="mb-3 mt-7 text-xl font-bold">Following</h2>
      <div className="space-y-2">
        {follows.data?.length === 0 && (
          <p className="rounded-2xl bg-card p-5 text-sm text-muted-foreground shadow-card">
            You're not following anyone yet. Tap Follow on a restaurant page.
          </p>
        )}
        {follows.data?.map((f) =>
          f.restaurants ? (
            <Link
              key={f.restaurant_id}
              to="/r/$slug"
              params={{ slug: f.restaurants.slug }}
              className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-card active:scale-[0.98]"
            >
              {f.restaurants.logo_url ? (
                <img
                  src={f.restaurants.logo_url}
                  alt=""
                  className="size-12 rounded-xl object-cover"
                />
              ) : (
                <div className="grid size-12 place-items-center rounded-xl bg-primary-soft text-xl">
                  {emojiFor(f.restaurants.category)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{f.restaurants.name}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {f.restaurants.neighbourhood}
                </p>
              </div>
              <ChevronRight className="size-5 text-muted-foreground" />
            </Link>
          ) : null,
        )}
      </div>

      {user && <SocialSettings userId={user.id} />}

      <Settings />

      <Button variant="outline" size="xl" className="mt-8 w-full shadow-none" onClick={signOut}>
        <LogOut className="size-5" /> Log out
      </Button>

      <DeleteAccount onDeleted={signOut} />

      <p className="mt-6 flex justify-center gap-5 pb-4 text-sm font-semibold text-muted-foreground">
        <Link to="/privacy">Privacy</Link>
        <Link to="/terms">Terms</Link>
      </p>
    </div>
  );
}

function DeleteAccount({ onDeleted }: { onDeleted: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setBusy(true);
    setError(null);
    const { error } = await supabase.rpc("delete_my_account");
    if (error) {
      setBusy(false);
      setError(error.message);
      return;
    }
    toast.success("Your account was deleted");
    await onDeleted();
  };
  if (!open)
    return (
      <button
        onClick={() => setOpen(true)}
        className="mt-4 w-full py-2 text-sm font-semibold text-destructive"
      >
        Delete account
      </button>
    );
  return (
    <section className="mt-4 rounded-3xl border-2 border-destructive/40 bg-card p-5">
      <h2 className="text-lg font-extrabold">Delete your account?</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        This removes your profile, friends, activity, reviews, stamps, rewards, votes, deal sign-ups
        and event RSVPs for good. Restaurants keep past orders for their records, without your name.
        You can't undo this.
      </p>
      <input
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        placeholder="Type DELETE to confirm"
        autoCapitalize="characters"
        className="mt-3 h-11 w-full rounded-2xl border bg-background px-3 text-sm"
      />
      {error && <p className="mt-2 text-sm font-semibold text-destructive">{error}</p>}
      <div className="mt-3 flex gap-2">
        <Button
          variant="outline"
          className="flex-1"
          onClick={() => {
            setOpen(false);
            setTyped("");
            setError(null);
          }}
        >
          Keep it
        </Button>
        <Button
          variant="destructive"
          className="flex-1"
          disabled={typed.trim().toUpperCase() !== "DELETE" || busy}
          onClick={run}
        >
          {busy ? "Deleting…" : "Delete forever"}
        </Button>
      </div>
    </section>
  );
}

function Settings() {
  const [theme, setTheme] = useTheme();
  const [vortex, setVortex] = useState(false);
  useEffect(() => setVortex(getVortexPreview()), []);
  const opts: { key: ThemeChoice; label: string; icon: typeof Sun }[] = [
    { key: "light", label: "Light", icon: Sun },
    { key: "dark", label: "Dark", icon: Moon },
    { key: "auto", label: "Auto", icon: SunMoon },
  ];
  return (
    <section className="mt-7 space-y-3">
      <h2 className="text-xl font-bold">Explore</h2>
      <div className="grid grid-cols-2 gap-2">
        <Link
          to="/best"
          className="flex items-center gap-2 rounded-2xl bg-secondary p-4 font-semibold"
        >
          <Trophy className="size-5 text-primary" /> Best in the Peg
        </Link>
        <Link
          to="/crawls"
          className="flex items-center gap-2 rounded-2xl bg-secondary p-4 font-semibold"
        >
          <Footprints className="size-5 text-primary" /> Food crawls
        </Link>
        <Link
          to="/events"
          className="col-span-2 flex items-center gap-2 rounded-2xl bg-secondary p-4 font-semibold"
        >
          <span className="text-lg">📅</span> What's on in Winnipeg
        </Link>
        <Link
          to="/decide"
          className="col-span-2 flex items-center gap-2 rounded-2xl bg-secondary p-4 font-semibold"
        >
          <Dices className="size-5 text-primary" /> Decide: spin or swipe with friends
        </Link>
        <Link
          to="/for-restaurants"
          className="col-span-2 flex items-center gap-2 rounded-2xl bg-secondary p-4 font-semibold"
        >
          <span className="text-lg">👩‍🍳</span> Own a restaurant? List it free
        </Link>
      </div>
      <h2 className="pt-3 text-xl font-bold">Appearance</h2>
      <div
        className="grid grid-cols-3 gap-1 rounded-2xl bg-secondary p-1"
        role="radiogroup"
        aria-label="Theme"
      >
        {opts.map((o) => (
          <button
            key={o.key}
            role="radio"
            aria-checked={theme === o.key}
            onClick={() => setTheme(o.key)}
            className={`flex h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-bold ${
              theme === o.key ? "bg-card shadow-card" : "text-muted-foreground"
            }`}
          >
            <o.icon className="size-4" /> {o.label}
          </button>
        ))}
      </div>
      <label className="flex items-center justify-between gap-3 rounded-2xl bg-secondary p-4">
        <span className="flex items-center gap-3">
          <Snowflake className="size-5 text-sky-600" />
          <span>
            <span className="block font-semibold">Preview Polar Vortex mode</span>
            <span className="block text-xs text-muted-foreground">
              See the app at -32°C. Turns on by itself when it's really that cold.
            </span>
          </span>
        </span>
        <input
          type="checkbox"
          className="size-5 accent-[var(--primary)]"
          checked={vortex}
          onChange={(e) => {
            setVortex(e.target.checked);
            setVortexPreview(e.target.checked);
          }}
        />
      </label>
    </section>
  );
}
