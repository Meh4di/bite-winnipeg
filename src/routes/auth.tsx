import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { fetchRole, useAuth, type BiteRole } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string; as?: "owner" } => {
    const r = search["redirect"];
    const ok =
      typeof r === "string" &&
      /^\/(checkout|drops|passport|social|people\/[0-9a-f-]{36}|unlock\/[0-9a-f-]{36}(\?crew=[0-9a-f-]{36})?|claim\/[0-9a-f-]{36}|r\/[a-z0-9-]+|events(\/new|\/[0-9a-f-]{36})?|decide(\/[A-Za-z0-9]{5})?|stamp\/[a-z0-9-]+\/[A-Za-z0-9]{6}|orders\/[a-f0-9-]+)$/.test(
        r,
      );
    const as = search["as"] === "owner" ? ("owner" as const) : undefined;
    return { ...(ok ? { redirect: r } : {}), ...(as ? { as } : {}) };
  },
  head: () => ({
    meta: [
      { title: "Sign in — Bity" },
      {
        name: "description",
        content: "Sign in or create your Bity account as a foodie or restaurant owner.",
      },
      { property: "og:title", content: "Sign in — Bity" },
      { property: "og:description", content: "Join Bity, Winnipeg's food app." },
    ],
  }),
  component: AuthPage,
});

const field =
  "h-13 w-full rounded-2xl border bg-card px-4 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15";

function AuthPage() {
  const { redirect, as } = Route.useSearch();
  const [mode, setMode] = useState<"signin" | "signup">(as === "owner" ? "signup" : "signin");
  const [forgot, setForgot] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const sendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (error) return void toast.error(error.message);
    setResetSent(true);
  };
  const [role, setRole] = useState<BiteRole>(as === "owner" ? "restaurant_owner" : "customer");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const navigate = useNavigate();
  const { user, role: currentRole, loading, refreshRole } = useAuth();
  // A signed-in customer who came here to list a restaurant gets the choice instead of a bounce.
  const addingBusiness = as === "owner" && !!user && currentRole === "customer";
  // Redirects can carry a query (e.g. a crew invite link), so split it into path + search.
  const go = (path: string) => {
    const [to, qs] = path.split("?");
    navigate({
      to,
      search: qs ? Object.fromEntries(new URLSearchParams(qs)) : undefined,
      replace: true,
    } as never);
  };

  useEffect(() => {
    if (!loading && user && currentRole && !addingBusiness)
      go(redirect ?? (currentRole === "restaurant_owner" ? "/owner" : "/"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user, currentRole, navigate, redirect, addingBusiness]);

  const addBusiness = async () => {
    setBusy(true);
    const { error } = await supabase.rpc("become_restaurant_owner");
    if (error) {
      setBusy(false);
      toast.error(error.message);
      return;
    }
    await refreshRole();
    setBusy(false);
    go(redirect ?? "/owner");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin, data: { full_name: name, role } },
        });
        if (error) throw error;
        if (!data.session) setSent(true);
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        const r = await fetchRole(data.user.id);
        go(redirect ?? (r === "restaurant_owner" ? "/owner" : "/"));
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (addingBusiness)
    return (
      <div className="flex min-h-dvh flex-col justify-center px-6 animate-screen">
        <p className="text-6xl">👩‍🍳</p>
        <h1 className="mt-4 text-3xl font-extrabold leading-tight">List your restaurant</h1>
        <p className="mt-2 text-muted-foreground">
          You're signed in as <b>{user?.email}</b>. Add a business to this account, or use a
          different email for the restaurant.
        </p>
        <Button size="xl" className="mt-6 w-full" disabled={busy} onClick={addBusiness}>
          {busy ? "One sec…" : "Add a business to this account"}
        </Button>
        <Button
          variant="outline"
          size="xl"
          className="mt-3 w-full shadow-none"
          disabled={busy}
          onClick={async () => {
            await supabase.auth.signOut();
            setMode("signup");
            setRole("restaurant_owner");
          }}
        >
          Use a different email
        </Button>
        <button
          onClick={() => navigate({ to: "/" })}
          className="mt-4 h-12 text-sm text-muted-foreground"
        >
          Not now
        </button>
      </div>
    );

  if (sent)
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-8 text-center animate-screen">
        <p className="text-6xl">📬</p>
        <h1 className="mt-4 text-3xl font-extrabold">Check your inbox</h1>
        <p className="mt-2 text-muted-foreground">
          We sent a confirmation link to <b>{email}</b>. Tap it to finish creating your account.
        </p>
        <Button
          variant="ghost"
          className="mt-6"
          onClick={() => {
            setSent(false);
            setMode("signin");
          }}
        >
          Back to sign in
        </Button>
      </div>
    );

  return (
    <div className="flex min-h-dvh flex-col px-6 pb-10 pt-[max(env(safe-area-inset-top),3rem)] animate-screen">
      <div className="flex items-center gap-3">
        <img src="/icons/icon-192.png" alt="Bity" className="size-14 rounded-2xl shadow-pop" />
        <span className="font-display text-3xl font-extrabold">bity</span>
      </div>
      <h1 className="mt-8 text-4xl font-extrabold leading-[1.05]">
        {forgot
          ? "Reset your password."
          : mode === "signin"
            ? "Welcome back."
            : "Winnipeg's tastiest app."}
      </h1>
      <p className="mt-2 text-muted-foreground">
        {forgot
          ? "It happens. We'll email you a link."
          : mode === "signin"
            ? "Sign in to keep biting."
            : "Create an account in seconds."}
      </p>

      {forgot ? (
        <form onSubmit={sendReset} className="mt-8 space-y-3">
          {resetSent ? (
            <p className="rounded-2xl bg-success/10 p-4 text-sm font-semibold text-success">
              📬 Check your email. We sent a link to reset your password. It can take a minute, and
              check your spam folder too.
            </p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                Enter the email you signed up with and we'll send you a link to set a new password.
              </p>
              <input
                className={field}
                type="email"
                placeholder="Email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Button type="submit" size="xl" className="w-full" disabled={busy}>
                {busy ? "Sending…" : "Send reset link"}
              </Button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setForgot(false);
              setResetSent(false);
            }}
            className="h-12 w-full text-sm font-semibold text-primary"
          >
            ← Back to sign in
          </button>
        </form>
      ) : (
        <form onSubmit={submit} className="mt-8 space-y-3">
          {mode === "signup" && (
            <>
              <p className="text-sm font-semibold">I am a…</p>
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    ["customer", "😋", "Foodie", "Find & order food"],
                    ["restaurant_owner", "👩‍🍳", "Restaurant", "List my spot (we verify you)"],
                  ] as const
                ).map(([value, emoji, title, sub]) => (
                  <button
                    type="button"
                    key={value}
                    onClick={() => setRole(value)}
                    className={`rounded-2xl border-2 p-4 text-left transition-all active:scale-95 ${
                      role === value ? "border-primary bg-primary-soft" : "border-border bg-card"
                    }`}
                  >
                    <span className="text-3xl">{emoji}</span>
                    <p className="mt-2 font-bold">{title}</p>
                    <p className="text-xs text-muted-foreground">{sub}</p>
                  </button>
                ))}
              </div>
              <input
                className={field}
                placeholder="Your name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </>
          )}
          <input
            className={field}
            type="email"
            placeholder="Email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            className={field}
            type="password"
            placeholder="Password"
            minLength={6}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {mode === "signin" && (
            <button
              type="button"
              onClick={() => setForgot(true)}
              className="-mt-1 block text-sm font-semibold text-muted-foreground"
            >
              Forgot password?
            </button>
          )}
          <Button type="submit" size="xl" className="w-full" disabled={busy}>
            {busy ? "One sec…" : mode === "signin" ? "Sign in" : "Create account"}
          </Button>
          {mode === "signup" && (
            <p className="text-center text-xs text-muted-foreground">
              By creating an account you agree to our{" "}
              <Link to="/terms" className="font-semibold underline">
                Terms
              </Link>{" "}
              and{" "}
              <Link to="/privacy" className="font-semibold underline">
                Privacy policy
              </Link>
              .
            </p>
          )}
        </form>
      )}

      {!forgot && (
        <>
          <button
            onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
            className="mt-6 h-12 text-sm font-semibold text-primary"
          >
            {mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
          </button>
          <button
            onClick={() => navigate({ to: "/" })}
            className="h-12 text-sm text-muted-foreground"
          >
            Just browsing →
          </button>
        </>
      )}
    </div>
  );
}
