"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import WhatsAppSync from "@/components/WhatsAppSync";
import { EmptyState, ErrorNotice, Loading, PageHeader, StatusPill } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { apiJson } from "@/lib/supabase-browser";
import type { AuditLog, Chain } from "@/lib/types";

interface DashboardData {
  stats: { total: number; active: number; completed: number; flagged: number; pendingHandovers: number };
  recentChains: Chain[];
  recentActivity: AuditLog[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiJson<DashboardData>("/api/dashboard")
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load dashboard."));
  }, []);

  const stats = data
    ? [
        { label: "Total chains", value: data.stats.total, note: "All registered items" },
        { label: "Active", value: data.stats.active, note: "Not yet delivered" },
        { label: "Completed", value: data.stats.completed, note: "Delivery confirmed" },
        { label: "Pending handovers", value: data.stats.pendingHandovers, note: "Awaiting receiver confirmation" },
        { label: "Flagged", value: data.stats.flagged, note: "Suspicious activity detected", warn: data.stats.flagged > 0 },
      ]
    : [];

  return (
    <Shell>
      <PageHeader
        eyebrow="Operations"
        title="Dashboard"
        description="Live custody across every registered chain. Counts come directly from your Supabase database — never from sample data."
        actions={
          <>
            <Link className="btn btn-secondary" href="/simulator">WhatsApp simulator</Link>
            <Link className="btn btn-primary" href="/register">+ Register item</Link>
          </>
        }
      />

      <div style={{ marginBottom: 24 }}>
        <WhatsAppSync />
      </div>

      {error && <ErrorNotice message={error} />}
      {!data && !error && <Loading label="Loading custody overview…" />}

      {data && (
        <>
          <section className="stats-grid" aria-label="Chain statistics">
            {stats.map((stat) => (
              <article className={`card stat-card ${stat.warn ? "warn" : ""}`} key={stat.label}>
                <div className="stat-label">{stat.label}</div>
                <div className="stat-value">{stat.value}</div>
                <div className="stat-note">{stat.note}</div>
              </article>
            ))}
          </section>

          <div className="detail-grid">
            <section className="card table-card">
              <div style={{ padding: "22px 24px 6px" }}>
                <h2>Recent chains</h2>
                <p className="muted small">Newest registrations and their current status.</p>
              </div>
              {data.recentChains.length === 0 ? (
                <div style={{ padding: 24 }}>
                  <EmptyState
                    title="No chains yet"
                    description="Register your first item here, or send NEW CHAIN over WhatsApp once Twilio is connected."
                    action={<Link className="btn btn-primary" href="/register">Register an item</Link>}
                  />
                </div>
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr><th>Code</th><th>Item &amp; route</th><th>Custodian</th><th>Status</th></tr>
                    </thead>
                    <tbody>
                      {data.recentChains.map((chain) => (
                        <tr key={chain.id}>
                          <td><Link className="mono" href={`/chains/${chain.chain_code}`}>{chain.chain_code}</Link></td>
                          <td>
                            {chain.item_description}
                            <span className="sub">{chain.origin_location} → {chain.destination_location}</span>
                          </td>
                          <td className="mono">{chain.current_custodian_phone}</td>
                          <td><StatusPill status={chain.status} flagged={chain.is_flagged} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="card">
              <h2>🔔 Notifications &amp; alerts</h2>
              <p className="muted small" style={{ marginBottom: 16 }}>From the append-only audit trail.</p>
              {data.recentActivity.length === 0 ? (
                <p className="muted">No activity recorded yet.</p>
              ) : (
                <div className="stack" style={{ gap: 14 }}>
                  {data.recentActivity.map((log) => (
                    <div key={log.id}>
                      <strong className="small">{log.action.replace(/_/g, " ")}</strong>
                      {log.chains?.chain_code && (
                        <>
                          {" · "}
                          <Link className="mono small" href={`/chains/${log.chains.chain_code}`}>{log.chains.chain_code}</Link>
                        </>
                      )}
                      <div className="muted small">
                        {log.actor || "system"} · {log.source} · {formatDate(log.created_at)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div className="inline-actions">
                <Link className="btn btn-secondary btn-small" href="/audit">Full audit history</Link>
                <Link className="btn btn-secondary btn-small" href="/handovers">Pending handovers</Link>
              </div>
            </section>
          </div>
        </>
      )}
    </Shell>
  );
}
