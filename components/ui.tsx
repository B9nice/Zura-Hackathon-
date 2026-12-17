import Link from "next/link";
import type { ReactNode } from "react";
import { statusLabel } from "@/lib/format";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="logo" aria-label="Prova — Proof, not promises">
      <span className="logo-mark" aria-hidden="true">
        <svg viewBox="0 0 48 48" width="36" height="36" fill="none" preserveAspectRatio="xMidYMid meet">
          <path d="M24 3l16 6v13c0 10-6.8 17.4-16 23C14.8 39.4 8 32 8 22V9l16-6z" fill="#0d1206" stroke="#b6e61e" strokeWidth="3" strokeLinejoin="round" />
          <path d="M17 27.5a5.5 5.5 0 0 1 0-7.8l3-3a5.5 5.5 0 0 1 7.8 7.8l-1.5 1.5" stroke="#b6e61e" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M31 20.5a5.5 5.5 0 0 1 0 7.8l-3 3a5.5 5.5 0 0 1-7.8-7.8l1.5-1.5" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M18.5 24.5l4 4 7.5-8" stroke="#b6e61e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" opacity="0" />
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
