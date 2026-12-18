"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { getSupabaseBrowser } from "@/lib/supabase-browser";
import { Loading, Logo, SetupNotice } from "./ui";
import BackButton from "./BackButton";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: "▦" },
  { href: "/register", label: "Register Item", icon: "+" },
  { href: "/bulk", label: "Bulk Exam Send", icon: "▦" },
  { href: "/chains", label: "All Chains", icon: "⛓" },
  { href: "/handovers", label: "Handovers", icon: "⇄" },
  { href: "/verify", label: "Verification Centre", icon: "✓" },
  { href: "/simulator", label: "WhatsApp Simulator", icon: "✉" },
  { href: "/audit", label: "Audit History", icon: "≡" },
  { href: "/settings", label: "Settings & Setup", icon: "⚙" },
];

export default function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [state, setState] = useState<"loading" | "ready" | "unconfigured">("loading");
  const [email, setEmail] = useState<string>("");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowser();
    if (!supabase) {
      setState("unconfigured");
      return;
    }
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (!data.session) {
        router.replace(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      setEmail(data.session.user.email ?? "");
      setState("ready");
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) router.replace("/login");
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [pathname, router]);

  async function signOut() {
    const supabase = getSupabaseBrowser();
    await supabase?.auth.signOut();
    router.replace("/login");
  }

  return (
    <div className="shell">
      <aside className={`sidebar ${menuOpen ? "open" : ""}`}>
        <Link href="/" className="sidebar-logo" onClick={() => setMenuOpen(false)}>
          <Logo />
        </Link>
        <p className="sidebar-tagline">Chain of custody, verified at every handover.</p>
        <nav className="side-nav" aria-label="Dashboard">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={pathname === item.href || pathname.startsWith(`${item.href}/`) ? "active" : ""}
              onClick={() => setMenuOpen(false)}
            >
              <span aria-hidden="true">{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-footer">
          {email && <p className="sidebar-email">{email}</p>}
          <button className="btn btn-ghost btn-small" onClick={signOut} type="button">
            Sign out
          </button>
          <Link className="sidebar-home" href="/">
            ← Back to site
          </Link>
        </div>
      </aside>

      <div className="shell-main">
        <div className="mobile-bar">
          <BackButton />
          <Link href="/dashboard">
            <Logo />
          </Link>
          <button
            className="btn btn-secondary btn-small"
            type="button"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? "Close" : "Menu"}
          </button>
        </div>
        <main className="content">
          <div style={{ marginBottom: 14 }}><BackButton /></div>
          {state === "loading" && <Loading label="Checking your session…" />}
          {state === "unconfigured" && (
            <>
              <SetupNotice message="Supabase public environment variables are missing, so sign-in cannot start. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, then reload." />
              {pathname === "/settings" ? children : null}
            </>
          )}
          {state === "ready" && children}
        </main>
      </div>
    </div>
  );
}
