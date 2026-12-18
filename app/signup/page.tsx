"use client";
import Link from "next/link";
import BackButton from "@/components/BackButton";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Logo } from "@/components/ui";
import { getSupabaseBrowser } from "@/lib/supabase-browser";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [organisation, setOrganisation] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault(); setError(""); setNotice(""); setBusy(true);
    try {
      const supabase = getSupabaseBrowser();
      if (!supabase) throw new Error("Sign-up is not configured yet.");
      const { data, error: err } = await supabase.auth.signUp({
        email, password,
        options: { data: { full_name: name, organisation }, emailRedirectTo: `${window.location.origin}/dashboard` },
      });
      if (err) throw err;
      if (data.session) router.replace("/dashboard");
      else setNotice("Account created. Check your email to confirm, then sign in.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Sign-up failed.";
      setError(/rate limit/i.test(msg)
        ? "Email limit reached for now. Wait a few minutes and try again, or sign in if you already created this account."
        : /already registered|already exists/i.test(msg)
          ? "This email already has a Prova account. Go to Sign in instead."
          : msg);
    } finally { setBusy(false); }
  }

  return (
    <main className="auth-wrap">
      <section className="card auth-card">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}><BackButton /><Link href="/" aria-label="Prova home"><Logo /></Link></div>
        <h1>Create your Prova account</h1>
        <p className="muted">For schools, WAEC centres, government agencies, dispatch companies and organisations that send packages. Receivers and riders do not need an account — WhatsApp is enough.</p>
        {error && <section className="notice notice-error" role="alert"><div><strong>Sign-up problem.</strong><p>{error}</p></div></section>}
        {notice && <section className="notice notice-success" role="status"><div><strong>Almost there.</strong><p>{notice}</p></div></section>}
        <form onSubmit={onSubmit} style={{ display: "grid", gap: 14, marginTop: 18 }}>
          <div className="field"><label>Your name</label><input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Chinagorom" /></div>
          <div className="field"><label>Organisation / school / company</label><input required value={organisation} onChange={(e) => setOrganisation(e.target.value)} placeholder="e.g. WAEC Centre, Hall B" /></div>
          <div className="field"><label>Email</label><input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div className="field"><label>Password</label><input required type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" /></div>
          <button className="btn btn-primary" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
        </form>
        <p className="muted small" style={{ marginTop: 16 }}>Already have an account? <Link href="/login">Sign in</Link></p>
      </section>
    </main>
  );
}
