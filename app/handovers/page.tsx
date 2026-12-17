"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { EmptyState, ErrorNotice, Loading, PageHeader, StatusPill } from "@/components/ui";
import { formatDate, timeUntil } from "@/lib/format";
import { apiJson } from "@/lib/supabase-browser";
import type { PendingHandover } from "@/lib/types";

export default function HandoversPage() {
  const [handovers, setHandovers] = useState<PendingHandover[] | null>(null);
  const [filter, setFilter] = useState("pending");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    try {
      const result = await apiJson<{ handovers: PendingHandover[] }>(`/api/handovers?status=${filter}`);
      setHandovers(result.handovers);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load handovers.");
      setHandovers([]);
    }
  }, [filter]);

  useEffect(() => {
    setHandovers(null);
    load();
  }, [load]);

  async function confirm(handover: PendingHandover) {
    const code = handover.chains?.chain_code;
    if (!code) return;
    setBusyId(handover.id);
    setError("");
    setNotice("");
    try {
      await apiJson(`/api/chains/${code}/confirm`, {
        method: "POST",
        body: JSON.stringify({ confirmerPhone: handover.to_phone }),
      });
      setNotice(`Receipt confirmed for ${code}. Custody moved to ${handover.to_phone}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Confirmation failed.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <Shell>
      <PageHeader
        eyebrow="Custody transfers"
        title="Handover management"
        description="Pending handovers expire after 24 hours and flag their chain. Custody moves only when the intended receiver confirms."
      />

      <div className="toolbar">
        <select aria-label="Filter handovers" value={filter} onChange={(event) => setFilter(event.target.value)}>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="expired">Expired</option>
          <option value="all">All handovers</option>
        </select>
        <button className="btn btn-secondary" type="button" onClick={load}>Refresh</button>
      </div>

      {error && <ErrorNotice message={error} />}
      {notice && (
        <section className="notice notice-success" role="status"><div><strong>Done.</strong><p>{notice}</p></div></section>
      )}
      {handovers === null && !error && <Loading label="Loading handovers…" />}

      {handovers !== null && handovers.length === 0 && !error && (
        <EmptyState
          title={filter === "pending" ? "No pending handovers" : "Nothing here yet"}
          description="When a custodian initiates a handover from the dashboard or WhatsApp, it will appear here until the receiver confirms."
          action={<Link className="btn btn-primary" href="/chains">View chains</Link>}
        />
      )}

      {handovers !== null && handovers.length > 0 && (
        <section className="card table-card">
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>Chain</th><th>From → To</th><th>Type</th><th>Status</th><th>Expires / confirmed</th><th>Action</th></tr>
              </thead>
              <tbody>
                {handovers.map((handover) => (
                  <tr key={handover.id}>
                    <td>
                      {handover.chains?.chain_code ? (
                        <Link className="mono" href={`/chains/${handover.chains.chain_code}`}>{handover.chains.chain_code}</Link>
                      ) : "—"}
                      <span className="sub">
                        {handover.chains?.item_description} · {handover.chains?.origin_location} → {handover.chains?.destination_location}
                      </span>
                    </td>
                    <td className="mono">{handover.from_phone}<br />→ {handover.to_phone}</td>
                    <td>{handover.is_final ? "Final delivery" : "Custody transfer"}{handover.note && <span className="sub">{handover.note}</span>}</td>
                    <td><StatusPill status={handover.status} /></td>
                    <td className="muted">
                      {handover.status === "pending"
                        ? `${formatDate(handover.expires_at)} (${timeUntil(handover.expires_at)})`
                        : formatDate(handover.confirmed_at ?? handover.created_at)}
                    </td>
                    <td>
                      {handover.status === "pending" ? (
                        <button
                          className="btn btn-primary btn-small"
                          type="button"
                          disabled={busyId === handover.id}
                          onClick={() => confirm(handover)}
                        >
                          {busyId === handover.id ? "Confirming…" : "Confirm as receiver"}
                        </button>
                      ) : (
                        <span className="muted small">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <p className="muted small" style={{ marginTop: 16 }}>
        Dashboard confirmation is an admin-assisted path for demonstrations. In live operation the
        receiver confirms from their own WhatsApp by sending <code>CONFIRM: CODE</code>.
      </p>
    </Shell>
  );
}
