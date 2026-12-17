"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiJson } from "@/lib/supabase-browser";

interface PollSummary {
  scanned: number;
  processed: number;
  ignored: number;
  duplicates: number;
  repliesSent: number;
  failures: number;
}

/**
 * Manual + optional auto polling for the no-webhook fallback. While the
 * toggle is on and this page stays open, the inbox is synced every 15s.
 * For hands-free operation, point an external cron at the same endpoint
 * with the CRON_SECRET bearer token (see README).
 */
export default function WhatsAppSync({ compact = false }: { compact?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [auto, setAuto] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const busyRef = useRef(false);

  const sync = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      const summary = await apiJson<PollSummary>("/api/whatsapp/poll", { method: "POST" });
      setMessage(
        `Synced ${new Date().toLocaleTimeString()}: scanned ${summary.scanned}, processed ${summary.processed} command(s), ` +
          `ignored ${summary.ignored}, duplicates skipped ${summary.duplicates}, replies sent ${summary.repliesSent}` +
          (summary.failures ? `, failures ${summary.failures}` : "") +
          ".",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "WhatsApp sync failed.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (!auto) return;
    sync();
    const timer = setInterval(sync, 15_000);
    return () => clearInterval(timer);
  }, [auto, sync]);

  return (
    <section className={compact ? "" : "card"} aria-label="WhatsApp inbox sync">
      {!compact && (
        <>
          <h2>Sync WhatsApp inbox</h2>
          <p className="muted small" style={{ margin: "8px 0 16px" }}>
            No-webhook fallback: CHAINTRACE polls Twilio for new inbound WhatsApp commands,
            processes each message once, and replies automatically. Use the button during the
            demo, or enable auto-sync while this page is open.
          </p>
        </>
      )}
      <div className="inline-actions" style={{ marginTop: compact ? 0 : undefined, alignItems: "center" }}>
        <button className="btn btn-primary btn-small" type="button" onClick={sync} disabled={busy}>
          {busy ? "Syncing…" : "Sync WhatsApp inbox"}
        </button>
        <label className="checkbox-row" style={{ alignItems: "center" }}>
          <input type="checkbox" checked={auto} onChange={(event) => setAuto(event.target.checked)} />
          Auto-sync every 15s while open
        </label>
      </div>
      {message && <p className="muted small" style={{ marginTop: 12 }} role="status">{message}</p>}
      {error && <p className="small" style={{ marginTop: 12, color: "#ffb3bb" }} role="alert">{error}</p>}
    </section>
  );
}
