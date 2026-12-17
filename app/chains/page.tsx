"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { EmptyState, ErrorNotice, Loading, PageHeader, StatusPill } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { apiJson } from "@/lib/supabase-browser";
import type { Chain } from "@/lib/types";

export default function ChainsPage() {
  const [chains, setChains] = useState<Chain[] | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  const load = useCallback(async () => {
    setError("");
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (status) params.set("status", status);
    if (flaggedOnly) params.set("flagged", "true");
    try {
      const result = await apiJson<{ chains: Chain[] }>(`/api/chains?${params.toString()}`);
      setChains(result.chains);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load chains.");
      setChains([]);
    }
  }, [search, status, flaggedOnly]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  return (
    <Shell>
      <PageHeader
        eyebrow="Registry"
        title="All chains"
        description="Search by code, item, route or custodian number. Flagged chains need review before the next handover."
        actions={<Link className="btn btn-primary" href="/register">+ Register item</Link>}
      />

      <div className="toolbar" role="search">
        <div className="grow">
          <input
            aria-label="Search chains"
            placeholder="Search code, item, Lagos, Abuja, +234…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <select aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="completed">Completed</option>
        </select>
        <label className="checkbox-row" style={{ alignItems: "center" }}>
          <input type="checkbox" checked={flaggedOnly} onChange={(event) => setFlaggedOnly(event.target.checked)} />
          Flagged only
        </label>
      </div>

      {error && <ErrorNotice message={error} />}
      {chains === null && !error && <Loading label="Loading chains…" />}

      {chains !== null && chains.length === 0 && !error && (
        <EmptyState
          title="No chains match"
          description="Try a different search or filter — or register the first item to start a custody chain."
          action={<Link className="btn btn-primary" href="/register">Register an item</Link>}
        />
      )}

      {chains !== null && chains.length > 0 && (
        <section className="card table-card">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Code</th><th>Item</th><th>Route</th><th>Current custodian</th><th>Status</th><th>Created</th>
                </tr>
              </thead>
              <tbody>
                {chains.map((chain) => (
                  <tr key={chain.id}>
                    <td><Link className="mono" href={`/chains/${chain.chain_code}`}>{chain.chain_code}</Link></td>
                    <td>{chain.item_description}</td>
                    <td>{chain.origin_location} → {chain.destination_location}</td>
                    <td className="mono">{chain.current_custodian_phone}</td>
                    <td><StatusPill status={chain.status} flagged={chain.is_flagged} /></td>
                    <td className="muted">{formatDate(chain.created_at)}</td>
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
