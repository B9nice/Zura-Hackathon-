"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { Logo, SetupNotice } from "@/components/ui";
import { getBrowserSupabaseConfig, getSupabaseBrowser } from "@/lib/supabase-browser";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/dashboard";
  const configured = getBrowserSupabaseConfig().configured;

  const [mode, setMode] = useState<"password" | "magic">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    const supabase = getSupabaseBrowser();
    if (!supabase) {
      setError("Supabase is not configured yet. Add the public environment variables first.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "password") {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
        router.replace(next.startsWith("/") ? next : "/dashboard");
      } else {
        const { error: otpError } = await supabase.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: `${window.location.origin}${next.startsWith("/") ? next : "/dashboard"}` },
        });
        if (otpError) throw otpError;
        setNotice("Magic link sent. Open it on this device to finish signing in.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-wrap">
      <section className="card auth-card">
        <Link href="/" aria-label="Prova home">
          <Logo />
        </Link>
        <h1>Sign in to Prova</h1>
        <p className="muted">
          For registered schools, agencies and dispatch organisations.
          Public tracking and verification need no account.
        </p>

        {!configured && (
          <SetupNotice message="Supabase public environment variables are missing, so sign-in cannot start yet." />
        )}
        {error && (
          <section className="notice notice-error" role="alert">
            <div>
              <strong>Sign-in problem.</strong>
              <p>{error}</p>
            </div>
          </section>
        )}
        {notice && (
          <section className="notice notice-success" role="status">
            <div>
              <strong>Check your inbox.</strong>
              <p>{notice}</p>
            </div>
          </section>
        )}

        <Link className="btn btn-primary" href="/signup" style={{ display: "block", textAlign: "center", margin: "18px 0 6px" }}>
          ✨ New here? Create normal account
        </Link>
        <p className="muted small" style={{ textAlign: "center" }}>Already have an account? Sign in below.</p>
        <div className="auth-tabs" role="tablist" aria-label="Sign-in method">
          <button type="button" className={mode === "password" ? "active" : ""} onClick={() => setMode("password")}>
            Email &amp; password
          </button>
          <button type="button" className={mode === "magic" ? "active" : ""} onClick={() => setMode("magic")}>
            Magic link
          </button>
        </div>

        <form onSubmit={onSubmit} className="stack" style={{ gap: 16 }}>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@company.com"
            />
          </div>
          {mode === "password" && (
            <div className="field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Your Supabase Auth password"
              />
              <span className="hint">Use the email and password from your Prova account.</span>
            </div>
          )}
          <button className="btn btn-primary" type="submit" disabled={busy || !configured}>
            {busy ? "Please wait…" : mode === "password" ? "Sign in" : "Email me a magic link"}
          </button>
        </form>

        <p className="muted small" style={{ marginTop: 22 }}>
          New to Prova? <Link href="/signup"><strong>Create a normal Prova account</strong></Link>
        </p>
        <p className="muted small">
          Just verifying an item? <Link href="/verify">Open the Verification Centre</Link> — no
          sign-in required.
        </p>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
