"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useState, type FormEvent } from "react";
import Shell from "@/components/Shell";
import DownloadQrLabel from "@/components/DownloadQrLabel";
import { ErrorNotice, Loading, PageHeader, StatusPill } from "@/components/ui";
import { eventLabel, formatDate, shortHash, statusLabel, timeUntil } from "@/lib/format";
import { apiFetch, apiJson } from "@/lib/supabase-browser";
import type { Chain, CustodyEvent, EvidenceFile, PendingHandover } from "@/lib/types";

interface Detail {
  chain: Chain;
  events: CustodyEvent[];
  pendingHandover: PendingHandover | null;
  handovers: PendingHandover[];
  evidence: EvidenceFile[];
  integrity: { valid: boolean; checkedEvents: number; problems: string[] };
}

export default function ChainDetailPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");

  const [toPhone, setToPhone] = useState("");
  const [isFinal, setIsFinal] = useState(false);
  const [note, setNote] = useState("");
  const [confirmPhone, setConfirmPhone] = useState("");
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [evidenceLat, setEvidenceLat] = useState("");
  const [evidenceLng, setEvidenceLng] = useState("");

  const load = useCallback(async () => {
    try {
      const result = await apiJson<Detail>(`/api/chains/${encodeURIComponent(code)}`);
      setDetail(result);
      setConfirmPhone(result.pendingHandover?.to_phone ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this chain.");
    }
  }, [code]);

  useEffect(() => {
    load();
  }, [load]);

  async function run(label: string, action: () => Promise<string>) {
    setBusy(label);
    setError("");
    setNotice("");
    try {
      setNotice(await action());
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy("");
    }
  }

  const chain = detail?.chain;

  return (
    <Shell>
      <PageHeader
        eyebrow="Chain details"
        title={chain ? chain.chain_code : code.toUpperCase()}
        description={chain ? `${chain.item_description} · ${chain.origin_location} → ${chain.destination_location}` : "Loading custody record…"}
        actions={
          <>
            <Link className="btn btn-secondary" href="/chains">← All chains</Link>
            {chain && (
              <a className="btn btn-primary" href={`/verify/${chain.chain_code}`} target="_blank" rel="noreferrer">
                Public verification
              </a>
            )}
          </>
        }
      />

      {error && <ErrorNotice message={error} />}
      {notice && (
        <section className="notice notice-success" role="status">
          <div><strong>Done.</strong><p>{notice}</p></div>
        </section>
      )}
      {!detail && !error && <Loading label="Loading custody timeline…" />}

      {detail && chain && (
        <div className="detail-grid">
          <div className="stack">
            <section className="card">
              <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
                <div>
                  <h2>Custody timeline</h2>
                  <p className="muted small">Append-only and hash-linked. Events are never edited or deleted.</p>
                </div>
                <StatusPill status={chain.status} flagged={chain.is_flagged} />
              </div>
              <div className="timeline" style={{ marginTop: 26 }}>
                {detail.events.map((event) => (
                  <div
                    className={`timeline-item ${event.event_type === "flagged" ? "flag" : event.confirmation_status === "pending" ? "pending" : ""}`}
                    key={event.id}
                  >
                    <span className="timeline-dot" aria-hidden="true" />
                    <div className="timeline-body">
                      <strong>#{event.sequence} · {eventLabel(event.event_type)}</strong>
                      <div className="timeline-meta">
                        {formatDate(event.created_at)}
                        {event.from_phone && event.to_phone && event.from_phone !== event.to_phone && (
                          <> · <span className="mono">{event.from_phone}</span> → <span className="mono">{event.to_phone}</span></>
                        )}
                        {event.actor_phone && <> · actor <span className="mono">{event.actor_phone}</span></>}
                        {" · "}{statusLabel(event.confirmation_status)}
                      </div>
                      {typeof event.metadata?.reason === "string" && (
                        <div className="timeline-meta">Reason: {String(event.metadata.reason).replace(/_/g, " ")}</div>
                      )}
                      <div className="hash-line mono">
                        hash {shortHash(event.event_hash)} · prev {shortHash(event.prev_hash)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="card">
              <h2>Evidence</h2>
              <p className="muted small">
                Photos or PDFs uploaded to the public <code>handoff-photos</code> bucket from the
                base schema — anyone with the photo URL can view it, and public verification
                exposes exact coordinates when provided. Add latitude/longitude to also record a
                legacy handoff row.
              </p>
              {detail.evidence.length === 0 ? (
                <p className="muted" style={{ marginTop: 14 }}>No evidence attached yet.</p>
              ) : (
                <div className="stack" style={{ gap: 10, marginTop: 16 }}>
                  {detail.evidence.map((file) => (
                    <div key={file.id} style={{ display: "flex", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }}>
                      <span>
                        {file.file_name}
                        <span className="muted small"> · {formatDate(file.created_at)} · {file.uploaded_by || "admin"}</span>
                      </span>
                      {file.signed_url && (
                        <a className="btn btn-secondary btn-small" href={file.signed_url} target="_blank" rel="noreferrer">Open</a>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <form
                style={{ marginTop: 20 }}
                onSubmit={(event: FormEvent) => {
                  event.preventDefault();
                  if (!evidenceFile) return;
                  run("evidence", async () => {
                    const form = new FormData();
                    form.set("code", chain.chain_code);
                    form.set("uploadedBy", chain.current_custodian_phone);
                    if (evidenceLat.trim()) form.set("latitude", evidenceLat.trim());
                    if (evidenceLng.trim()) form.set("longitude", evidenceLng.trim());
                    form.set("file", evidenceFile);
                    const response = await apiFetch("/api/evidence", { method: "POST", body: form });
                    const data = (await response.json().catch(() => ({}))) as { error?: string };
                    if (!response.ok) throw new Error(data.error || "Evidence upload failed.");
                    setEvidenceFile(null);
                    setEvidenceLat("");
                    setEvidenceLng("");
                    return "Evidence attached and recorded in the custody timeline.";
                  });
                }}
              >
                <div className="field">
                  <label htmlFor="evidence">Attach evidence (JPG, PNG, WebP, HEIC or PDF, max 10 MB)</label>
                  <input
                    id="evidence"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/heic,application/pdf"
                    onChange={(event) => setEvidenceFile(event.target.files?.[0] ?? null)}
                  />
                </div>
                <div className="form-grid" style={{ marginTop: 14 }}>
                  <div className="field">
                    <label htmlFor="evidenceLat">Latitude (optional)</label>
                    <input id="evidenceLat" value={evidenceLat} onChange={(e) => setEvidenceLat(e.target.value)} placeholder="6.5244" inputMode="decimal" />
                  </div>
                  <div className="field">
                    <label htmlFor="evidenceLng">Longitude (optional)</label>
                    <input id="evidenceLng" value={evidenceLng} onChange={(e) => setEvidenceLng(e.target.value)} placeholder="3.3792" inputMode="decimal" />
                  </div>
                </div>
                <div className="inline-actions">
                  <button className="btn btn-secondary" type="submit" disabled={!evidenceFile || busy === "evidence"}>
                    {busy === "evidence" ? "Uploading…" : "Upload evidence"}
                  </button>
                </div>
              </form>
            </section>
          </div>

          <div className="stack">
            <section className="card qr-box">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/qr/${chain.chain_code}`} alt={`QR code for chain ${chain.chain_code}`} />
              <p className="muted small" style={{ marginTop: 12 }}>
                Scan to open the public verification page for {chain.chain_code}.
              </p>
              <div className="inline-actions" style={{ justifyContent: "center" }}>
                <DownloadQrLabel code={chain.chain_code} item={chain.item_description} origin={chain.origin_location} destination={chain.destination_location} />
                <Link className="btn btn-ghost btn-small" href={`/verify/${chain.chain_code}`}>Verify</Link>
              </div>
            </section>

            <section className="card">
              <h2>Record</h2>
              <dl className="kv" style={{ marginTop: 10 }}>
                <div><dt>Item</dt><dd>{chain.item_description}</dd></div>
                <div><dt>Route</dt><dd>{chain.origin_location} → {chain.destination_location}</dd></div>
                <div><dt>Sender</dt><dd className="mono">{chain.sender_phone}</dd></div>
                <div><dt>Current custodian</dt><dd className="mono">{chain.current_custodian_phone}</dd></div>
                <div><dt>Status</dt><dd>{statusLabel(chain.status)}</dd></div>
                <div><dt>Created</dt><dd>{formatDate(chain.created_at)}</dd></div>
                {chain.completed_at && <div><dt>Completed</dt><dd>{formatDate(chain.completed_at)}</dd></div>}
                {chain.is_flagged && <div><dt>Flag</dt><dd>{(chain.flag_reason ?? "suspicious activity").replace(/_/g, " ")}</dd></div>}
              </dl>
              <div className={`verdict ${detail.integrity.valid ? "verdict-ok" : "verdict-bad"}`} style={{ margin: "18px 0 0" }}>
                <span className="verdict-icon" aria-hidden="true">{detail.integrity.valid ? "✓" : "✕"}</span>
                <div>
                  <strong>{detail.integrity.valid ? "Hash chain valid" : "Integrity check failed"}</strong>
                  <p className="muted small">
                    {detail.integrity.checkedEvents} event(s) recomputed.
                    {detail.integrity.problems.length > 0 && ` ${detail.integrity.problems.join(" ")}`}
                  </p>
                </div>
              </div>
              <p className="muted small" style={{ marginTop: 12 }}>
                This proves the digital record is unaltered. It does not by itself prove the
                physical item is authentic.
              </p>
            </section>

            {detail.pendingHandover ? (
              <section className="card">
                <h2>Pending handover</h2>
                <p className="muted" style={{ marginTop: 8 }}>
                  Awaiting confirmation from <span className="mono">{detail.pendingHandover.to_phone}</span>
                  {detail.pendingHandover.is_final ? " (final delivery)" : ""}.{" "}
                  {timeUntil(detail.pendingHandover.expires_at)} before expiry.
                </p>
                <p className="muted small" style={{ marginTop: 8 }}>
                  Primary path: the receiver replies <code>CONFIRM: {chain.chain_code}</code> on WhatsApp.
                  Dashboard confirmation below still requires the exact receiver number.
                </p>
                <form
                  style={{ marginTop: 16 }}
                  onSubmit={(event: FormEvent) => {
                    event.preventDefault();
                    run("confirm", async () => {
                      await apiJson(`/api/chains/${chain.chain_code}/confirm`, {
                        method: "POST",
                        body: JSON.stringify({ confirmerPhone: confirmPhone }),
                      });
                      return "Receipt confirmed. Custody has moved to the receiver.";
                    });
                  }}
                >
                  <div className="field">
                    <label htmlFor="confirmPhone">Receiver phone confirming receipt</label>
                    <input id="confirmPhone" required value={confirmPhone} onChange={(e) => setConfirmPhone(e.target.value)} inputMode="tel" />
                  </div>
                  <div className="inline-actions">
                    <button className="btn btn-primary" type="submit" disabled={busy === "confirm"}>
                      {busy === "confirm" ? "Confirming…" : "Confirm receipt"}
                    </button>
                  </div>
                </form>
              </section>
            ) : chain.status !== "completed" ? (
              <section className="card">
                <h2>Initiate handover</h2>
                <p className="muted small" style={{ marginTop: 6 }}>
                  Only the current custodian ({chain.current_custodian_phone}) can start a handover.
                  Custody changes only after the receiver confirms.
                </p>
                <form
                  style={{ marginTop: 16 }}
                  onSubmit={(event: FormEvent) => {
                    event.preventDefault();
                    run("handover", async () => {
                      const result = await apiJson<{ notification: { sent: boolean; reason?: string } }>(
                        `/api/chains/${chain.chain_code}/handover`,
                        {
                          method: "POST",
                          body: JSON.stringify({
                            fromPhone: chain.current_custodian_phone,
                            toPhone,
                            isFinal,
                            note,
                          }),
                        },
                      );
                      setToPhone("");
                      setNote("");
                      setIsFinal(false);
                      return result.notification.sent
                        ? "Handover initiated and the receiver was notified on WhatsApp."
                        : `Handover initiated. WhatsApp notification not sent: ${result.notification.reason ?? "not configured"}. Ask the receiver to send CONFIRM: ${chain.chain_code}.`;
                    });
                  }}
                >
                  <div className="stack" style={{ gap: 14 }}>
                    <div className="field">
                      <label htmlFor="toPhone">Receiver WhatsApp number</label>
                      <input id="toPhone" required value={toPhone} onChange={(e) => setToPhone(e.target.value)} placeholder="+2348012345678" inputMode="tel" />
                    </div>
                    <div className="field">
                      <label htmlFor="note">Note (optional)</label>
                      <input id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Agent collecting at Ikeja office" />
                    </div>
                    <label className="checkbox-row">
                      <input type="checkbox" checked={isFinal} onChange={(e) => setIsFinal(e.target.checked)} />
                      <span>Final delivery — confirming this handover completes the chain at {chain.destination_location}.</span>
                    </label>
                  </div>
                  <div className="inline-actions">
                    <button className="btn btn-primary" type="submit" disabled={busy === "handover"}>
                      {busy === "handover" ? "Initiating…" : "Initiate handover"}
                    </button>
                    <button
                      className="btn btn-ghost"
                      type="button"
                      disabled={busy === "complete"}
                      onClick={() =>
                        run("complete", async () => {
                          await apiJson(`/api/chains/${chain.chain_code}/complete`, {
                            method: "POST",
                            body: JSON.stringify({ actorPhone: chain.current_custodian_phone }),
                          });
                          return "Chain marked completed by the current custodian.";
                        })
                      }
                    >
                      Mark completed
                    </button>
                  </div>
                </form>
              </section>
            ) : (
              <section className="card">
                <h2>Delivery complete</h2>
                <p className="muted" style={{ marginTop: 8 }}>
                  This chain reached {chain.destination_location} and its full custody history remains
                  available for verification.
                </p>
              </section>
            )}
          </div>
        </div>
      )}
    </Shell>
  );
}
