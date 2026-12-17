import Link from "next/link";
import type { ReactNode } from "react";
import { statusLabel } from "@/lib/format";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="logo" aria-label="CHAINTRACE">
      <span className="logo-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="30" height="30" fill="none">
          <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#ct-grad)" />
          <path d="M11 21.5a4.5 4.5 0 0 1 0-6.36l2.2-2.2a4.5 4.5 0 0 1 6.36 6.36l-1.1 1.1" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M21 10.5a4.5 4.5 0 0 1 0 6.36l-2.2 2.2a4.5 4.5 0 0 1-6.36-6.36l1.1-1.1" stroke="#8dffbe" strokeWidth="2.4" strokeLinecap="round" />
          <defs>
            <linearGradient id="ct-grad" x1="2" y1="2" x2="30" y2="30">
              <stop stopColor="#064e2b" />
              <stop offset="1" stopColor="#00e065" />
            </linearGradient>
          </defs>
        </svg>
      </span>
      {!compact && (
        <span className="logo-text">
          CHAIN<span>TRACE</span>
        </span>
      )}
    </span>
  );
}

export function StatusPill({ status, flagged }: { status: string; flagged?: boolean }) {
  return (
    <span className="pill-row">
      <span className={`pill pill-${status}`}>{statusLabel(status)}</span>
      {flagged && <span className="pill pill-flagged">⚠ Flagged</span>}
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function SetupNotice({ message }: { message?: string }) {
  return (
    <section className="notice notice-setup" role="status">
      <div>
        <strong>Setup required before live data can load.</strong>
        <p>
          {message ||
            "CHAINTRACE never substitutes fake data for a real database. Connect Supabase and run the schema to continue."}
        </p>
      </div>
      <Link className="btn btn-secondary" href="/settings">
        Open setup checklist
      </Link>
    </section>
  );
}

export function ErrorNotice({ message }: { message: string }) {
  const isSetup = /setup|not configured|schema\.sql|environment variable/i.test(message);
  if (isSetup) return <SetupNotice message={message} />;
  return (
    <section className="notice notice-error" role="alert">
      <strong>Something went wrong.</strong>
      <p>{message}</p>
    </section>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="loading" role="status">
      <span className="spinner" aria-hidden="true" />
      {label}
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <section className="empty-state">
      <div className="empty-icon" aria-hidden="true">◇</div>
      <h2>{title}</h2>
      <p>{description}</p>
      {action}
    </section>
  );
}
