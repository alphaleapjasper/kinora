"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail, ShieldCheck } from "lucide-react";
import { Button, cn } from "@/components/ui";
import { LogoMark } from "@/components/shell/Logo";
import { sendMagicLink, signInWithProvider } from "@/lib/account";
import { useAccount } from "@/lib/store";

/** Sign in or create an account with an email link, Google or Apple (FR-ACC-001, FR-ACC-002). */
export default function SignInPage() {
  const config = useAccount((s) => s.config);
  const status = useAccount((s) => s.status);
  const [email, setEmail] = useState("");
  const [adult, setAdult] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devLink, setDevLink] = useState<string | null>(null);
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  // Development without an email provider: show the link that would have been emailed.
  useEffect(() => {
    if (!sent || !config?.devInbox) return;
    let stop = false;
    const poll = async () => {
      const r = (await fetch(`/api/dev/inbox?email=${encodeURIComponent(email.trim())}`).then((x) => x.json())) as { url: string | null };
      if (!stop && r.url) setDevLink(r.url);
      else if (!stop) setTimeout(poll, 600);
    };
    void poll();
    return () => {
      stop = true;
    };
  }, [sent, config?.devInbox, email]);

  if (status === "signed-in")
    return (
      <Shell>
        <h1 className="font-display text-[34px] text-fog-50">You&apos;re signed in</h1>
        <p className="mt-2 text-[14px] text-fog-400">Your projects save to your account automatically.</p>
        <Link href="/app" className="mt-6 inline-block">
          <Button variant="primary">Go to Home</Button>
        </Link>
      </Shell>
    );

  if (config && !config.accounts)
    return (
      <Shell>
        <h1 className="font-display text-[34px] text-fog-50">Accounts are off</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-fog-400">This server has no database configured, so Kinora runs in guest mode and keeps your work in this browser. Set DATABASE_URL to turn on accounts.</p>
      </Shell>
    );

  return (
    <Shell>
      {!sent ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!validEmail || !adult) return;
            setBusy(true);
            setError(null);
            try {
              await sendMagicLink(email.trim());
              setSent(true);
            } catch (err) {
              setError(err instanceof Error ? err.message : "Couldn't send the link.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <h1 className="font-display text-[34px] leading-tight text-fog-50">Save your films to an account</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-fog-400">No password. We&apos;ll email you a sign-in link. Projects you made as a guest in this browser come with you.</p>
          <label className="mt-6 block">
            <span className="text-[12px] font-medium text-fog-400">Email</span>
            <input
              type="email"
              autoComplete="email"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 h-11 w-full rounded-xl border border-white/[0.08] bg-ink-800 px-3.5 text-[15px] text-fog-50 outline-none placeholder:text-fog-600 focus:border-violet/60"
            />
          </label>
          <label className="mt-4 flex items-center gap-3 text-[14px] text-fog-200">
            <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} className="h-4 w-4 accent-violet" />
            I am 18 or older
          </label>
          {error && <p className="mt-3 text-[13px] text-danger">{error}</p>}
          <Button type="submit" variant="primary" size="lg" className="mt-5 w-full" disabled={!validEmail || !adult || busy}>
            <Mail className="h-4 w-4" /> {busy ? "Sending…" : "Email me a sign-in link"}
          </Button>
          {(config?.providers.google || config?.providers.apple) && (
            <div className="mt-4 grid gap-2">
              {config.providers.google && (
                <Button type="button" variant="outline" disabled={!adult} onClick={() => void signInWithProvider("google")}>
                  Continue with Google
                </Button>
              )}
              {config.providers.apple && (
                <Button type="button" variant="outline" disabled={!adult} onClick={() => void signInWithProvider("apple")}>
                  Continue with Apple
                </Button>
              )}
            </div>
          )}
          <p className="mt-5 flex items-start gap-2 text-[12px] leading-relaxed text-fog-500">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint" /> Kinora accounts are for adults. Making videos for children? Use kids-safe mode in any project.
          </p>
        </form>
      ) : (
        <div>
          <h1 className="font-display text-[34px] text-fog-50">Check your email</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-fog-400">
            We sent a sign-in link to <span className="text-fog-100">{email.trim()}</span>. It works once and expires in 10 minutes.
          </p>
          {config?.devInbox && (
            <div className={cn("mt-5 rounded-xl border border-dashed border-amber/40 bg-amber/5 p-3 text-[12.5px] text-fog-300")}>
              <div className="font-medium text-amber">Development mode: no email provider</div>
              {devLink ? (
                <a href={devLink} className="mt-1 block break-all text-violet underline">
                  Open the sign-in link
                </a>
              ) : (
                <div className="mt-1 text-fog-500">Waiting for the link…</div>
              )}
            </div>
          )}
          <Button variant="ghost" className="mt-5" onClick={() => (setSent(false), setDevLink(null))}>
            Use a different email
          </Button>
        </div>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-md px-6 pb-20 pt-16">
        <Link href="/app" className="inline-flex items-center gap-1.5 text-[13px] text-fog-500 hover:text-fog-100">
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </Link>
        <div className="mt-8">
          <LogoMark size={40} />
        </div>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}
