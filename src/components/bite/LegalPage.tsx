import type { ReactNode } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { CONTACT_EMAIL, LEGAL_UPDATED } from "@/lib/legal";

export function LegalPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <article className="animate-screen px-5 pb-16 pt-[max(env(safe-area-inset-top),1.25rem)]">
      <button
        onClick={() => router.history.back()}
        className="grid size-10 place-items-center rounded-full bg-card shadow-card"
        aria-label="Back"
      >
        <ArrowLeft className="size-5" />
      </button>
      <h1 className="mt-5 text-3xl font-extrabold leading-tight">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">Last updated {LEGAL_UPDATED}</p>
      <p className="mt-4 text-[15px] leading-relaxed">{intro}</p>
      <div className="legal mt-6 space-y-6 text-[15px] leading-relaxed">{children}</div>
      <section className="mt-8 rounded-3xl bg-secondary p-4 text-sm">
        <p className="font-bold">Questions?</p>
        <p className="mt-1">
          {CONTACT_EMAIL ? (
            <>
              Email us at{" "}
              <a className="font-semibold text-primary underline" href={`mailto:${CONTACT_EMAIL}`}>
                {CONTACT_EMAIL}
              </a>
              .
            </>
          ) : (
            "Reach the Bity team from inside the app and we'll get back to you."
          )}{" "}
          Bity is run from Winnipeg, Manitoba, Canada.
        </p>
        <p className="mt-3 flex gap-4 font-semibold text-primary">
          <Link to="/privacy">Privacy policy</Link>
          <Link to="/terms">Terms of use</Link>
        </p>
      </section>
    </article>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-extrabold">{title}</h2>
      <div className="mt-2 space-y-2 [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">{children}</div>
    </section>
  );
}
