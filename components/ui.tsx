import Link from "next/link";
import type { ReactNode } from "react";
import { statusLabel } from "@/lib/format";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="logo" aria-label="Prova — Proof, not promises">
      <span className="logo-mark" aria-hidden="true">
        <svg viewBox="0 0 40 48" width="30" height="36" fill="none">
          <rect x="4" y="3" width="32" height="17" rx="8.5" stroke="#b6e61e" strokeWidth="6" />
          <rect x="4" y="28" width="32" height="17" rx="8.5" stroke="#b6e61e" strokeWidth="6" />
          <path d="M13 23.5l5 5 9-9" stroke="#ffffff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {!compact && (
        <span className="logo-text">
          Prova
          <small className="logo-tagline">Proof, not promises.</small>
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
            "Prova never substitutes fake data for a real database. Connect Supabase and run the schema to continue."}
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
