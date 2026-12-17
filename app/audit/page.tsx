"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { EmptyState, ErrorNotice, Loading, PageHeader } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { apiJson } from "@/lib/supabase-browser";
import type { AuditLog } from "@/lib/types";

const ACTIONS = [
  "",
  "chain_created",
  "handover_initiated",
  "handover_confirmed",
  "delivery_confirmed",
  "verification_attempt",
  "suspicious_activity_flagged",
  "evidence_attached",
];

export default function AuditPage() {
  const [logs, setLogs] = useState<AuditLog[] | null>(null);
  const [action, setAction] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (action) params.set("action", action);
    if (search.trim()) params.set("search", search.trim());
    try {
      const result = await apiJson<{ logs: AuditLog[] }>(`/api/audit?${params.toString()}`);
      setLogs(result.logs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load audit history.");
      setLogs([]);
    }
  }, [action, search]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  return (
    <Shell>
      <PageHeader
        eyebrow="Accountability"
        title="Audit history"
        description="Append-only record of chain creation, transfers, confirmations, evidence, flags and verification attempts — including failed and suspicious ones."
      />

      <div className="toolbar" role="search">
        <div className="grow">
          <input
            aria-label="Search audit history"
            placeholder="Search actor number, email or action…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <select aria-label="Filter by action" value={action} onChange={(event) => setAction(event.target.value)}>
          {ACTIONS.map((value) => (
            <option key={value || "all"} value={value}>
              {value ? value.replace(/_/g, " ") : "All actions"}
            </option>
          ))}
        </select>
      </div>

      {error && <ErrorNotice message={error} />}
      {logs === null && !error && <Loading label="Loading audit trail…" />}
      {logs !== null && logs.length === 0 && !error && (
        <EmptyState
          title="No audit entries match"
          description="Actions will appear here as chains are created, handed over, confirmed and verified."
        />
      )}

      {logs !== null && logs.length > 0 && (
        <section className="card table-card">
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>When</th><th>Action</th><th>Chain</th><th>Actor</th><th>Source</th><th>Details</th></tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="muted">{formatDate(log.created_at)}</td>
                    <td>
                      <strong className="small">{log.action.replace(/_/g, " ")}</strong>
                      {log.action === "suspicious_activity_flagged" && (
                        <span className="sub" style={{ color: "#ffb3bb" }}>
                          {String(log.details?.reason ?? "").replace(/_/g, " ")}
                        </span>
                      )}
                    </td>
                    <td>
                      {log.chains?.chain_code ? (
                        <Link className="mono" href={`/chains/${log.chains.chain_code}`}>{log.chains.chain_code}</Link>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td className="mono">{log.actor || "system"}</td>
                    <td>{log.source}</td>
                    <td className="muted small">
                      {Object.entries(log.details ?? {})
                        .filter(([key]) => !["code", "reason"].includes(key))
                        .slice(0, 3)
                        .map(([key, value]) => `${key.replace(/_/g, " ")}: ${String(value)}`)
                        .join(" · ") || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </Shell>
  );
}
