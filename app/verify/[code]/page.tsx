"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { ErrorNotice, Loading, Logo, StatusPill } from "@/components/ui";
import { eventLabel, formatDate, shortHash, statusLabel } from "@/lib/format";

interface PublicVerification {
  exists: boolean;
  code?: string;
  chain?: {
    code: string;
    item_description: string;
    origin_location: string;
    destination_location: string;
    status: string;
    sender_masked?: string;
    current_custodian: string;
    is_flagged: boolean;
    created_at: string;
    completed_at: string | null;
  };
  integrity?: { valid: boolean; checkedEvents: number; problems: string[] } | null;
  pendingHandover?: { to_phone: string; expires_at: string; is_final: boolean } | null;
  warnings?: string[];
  sealedDocument?: { name: string | null; sha256: string; type: string | null; size: number | null; url: string | null } | null;
  scan?: { scanNumber: number; alreadyScanned: boolean; firstScan: boolean; maxScans: number | null; remaining: number | null; overLimit: boolean };
  timeline?: Array<{
    sequence: number;
    event_type: string;
    confirmation_status: string;
    from_phone: string;
    to_phone: string;
    event_hash: string;
    prev_hash: string;
    created_at: string;
  }>;
  legacyHandoffs?: Array<{
    handler_masked: string;
    location_lat: number;
    location_lng: number;
    photo_url: string;
    created_at: string;
  }>;
  disclaimer?: string;
  error?: string;
}

export default function PublicVerifyPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const [result, setResult] = useState<PublicVerification | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/verify/${encodeURIComponent(code)}`)
      .then(async (response) => {
        const data = (await response.json().catch(() => ({}))) as PublicVerification;
        if (response.status === 404) {
          setResult(data);
          return;
        }
        if (!response.ok) throw new Error(data.error || "Verification failed.");
        setResult(data);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Verification failed."));
  }, [code]);

  const warnings = result?.warnings ?? [];
  const integrityValid = result?.integrity?.valid;

  return (
    <>
      <header className="site-header">
        <div className="site-header-inner">
          <Link href="/" aria-label="Prova home"><Logo /></Link>
          <nav className="site-nav" aria-label="Site">
            <Link href="/verify">Verify another code</Link>
            <Link className="btn btn-primary btn-small" href="/dashboard">Dashboard</Link>
          </nav>
        </div>
      </header>

      <main className="wrap">
        <section className="verify-hero">
          <p className="eyebrow">Public verification</p>
          <h1 className="mono">{code.toUpperCase()}</h1>
          <p>
            Independent custody check for this chain code. Phone numbers are masked; the full
            record stays with authorised administrators.
          </p>
        </section>

        <div className="verify-card">
          {error && <ErrorNotice message={error} />}
          {!result && !error && <Loading label="Recomputing hash chain…" />}

          {result && !result.exists && (
            <section className="card">
              <div className="verdict verdict-bad">
                <span className="verdict-icon" aria-hidden="true">✕</span>
                <div>
                  <strong>No chain exists with this code.</strong>
                  <p className="muted small">
                    Check the code on the label and try again. If someone presented this code as
                    proof of custody, treat the item as unverified.
                  </p>
                </div>
              </div>
              <Link className="btn btn-secondary" href="/verify">Verify another code</Link>
            </section>
          )}

          {result?.exists && result.chain && (
            <div className="stack">
              {result.scan && (
                <section className="card" style={result.scan.alreadyScanned
                  ? { borderColor: "rgba(255,107,122,0.6)", background: "rgba(255,107,122,0.08)" }
                  : { borderColor: "rgba(182,230,30,0.55)" }}>
                  <strong>{result.scan.overLimit
                    ? `⚠️ Scan limit exceeded — this is scan number ${result.scan.scanNumber}`
                    : result.scan.maxScans === null
                      ? `✅ Scan ${result.scan.scanNumber} — organiser allowed unlimited scans`
                      : `✅ Scan ${result.scan.scanNumber} of ${result.scan.maxScans} allowed by the organiser`}</strong>
                  <p className="muted small" style={{ marginTop: 6 }}>
                    {result.scan.overLimit
                      ? "This pack has been scanned more times than the organiser allowed. It may have been opened or tampered with. Investigate before use."
                      : result.scan.maxScans === null
                        ? "Every scan is still recorded in the audit history."
                        : result.scan.remaining === 0
                          ? "That was the last allowed scan. Any further scan will be flagged as possible tampering."
                          : `${result.scan.remaining} allowed scan(s) remaining. Scans beyond the limit will be flagged.`}
                  </p>
                </section>
              )}
              {result.sealedDocument && (
                <section className="card">
                  <strong>🛡️ Sealed document</strong>
                  <p className="muted small">{result.sealedDocument.name} · fingerprint {String(result.sealedDocument.sha256).slice(0, 16)}…</p>
                  {result.sealedDocument.url ? (
                    result.sealedDocument.type?.startsWith("image/") ? (
                      <>
                        <a href={result.sealedDocument.url} target="_blank" rel="noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={result.sealedDocument.url} alt="Sealed exam paper - tap to view full size" style={{ width: "100%", height: "auto", display: "block", borderRadius: 12, background: "#fff" }} />
                        </a>
                        <p className="muted small" style={{ marginTop: 8 }}>Tap image to view full size. Download to print the exam paper.</p>
                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 8 }}>
                          <a className="btn btn-primary btn-small" href={result.sealedDocument.url} download={result.sealedDocument.name || "prova-exam-paper"}>⬇ Download exam paper</a>
                          <a className="btn btn-secondary btn-small" href={result.sealedDocument.url} target="_blank" rel="noreferrer">View full image</a>
                        </div>
                      </>
                    ) : (
                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><a className="btn btn-primary btn-small" href={result.sealedDocument.url} download={result.sealedDocument.name || "prova-exam-paper"}>⬇ Download exam paper</a><a className="btn btn-secondary btn-small" href={result.sealedDocument.url} target="_blank" rel="noreferrer">View full document</a></div>
                    )
                  ) : (
                    <p className="muted small">Original file is kept private by the organiser (fingerprint only), so exam questions cannot leak. Prova verified this QR and the exact sealed file fingerprint.</p>
                  )}
                </section>
              )}
              <section className="card">
                <div className={`verdict ${warnings.length ? "verdict-warn" : "verdict-ok"}`}>
                  <span className="verdict-icon" aria-hidden="true">{warnings.length ? "⚠" : "✓"}</span>
                  <div>
                    <strong>
                      {warnings.length
                        ? "Chain found — review the warnings below."
                        : "Chain found. Record integrity valid, no warnings."}
                    </strong>
                    <p className="muted small">
                      {result.integrity
                        ? `${result.integrity.checkedEvents} custody event(s) hash-checked.`
                        : ""}
                    </p>
                  </div>
                </div>

                {warnings.length > 0 && (
                  <ul className="warning-list" style={{ marginBottom: 22 }}>
                    {warnings.map((warning) => (
                      <li key={warning}>{warning}</li>
                    ))}
                  </ul>
                )}

                <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", marginBottom: 8 }}>
                  <div>
                    <h2>{result.chain.item_description}</h2>
                    <p className="muted">{result.chain.origin_location} → {result.chain.destination_location}</p>
                  </div>
                  <StatusPill status={result.chain.status} flagged={result.chain.is_flagged} />
                </div>

                <dl className="kv">
                  <div><dt>Status</dt><dd>{statusLabel(result.chain.status)}</dd></div>
                  <div><dt>Current custodian</dt><dd className="mono">{result.chain.current_custodian}</dd></div>
                  <div><dt>Registered</dt><dd>{formatDate(result.chain.created_at)}</dd></div>
                  {result.chain.completed_at && (
                    <div><dt>Completed</dt><dd>{formatDate(result.chain.completed_at)}</dd></div>
                  )}
                  <div>
                    <dt>Hash-chain integrity</dt>
                    <dd>{integrityValid ? "Valid ✓" : "Failed ✕"}</dd>
                  </div>
                  {result.pendingHandover && (
                    <div>
                      <dt>Pending handover</dt>
                      <dd>
                        To <span className="mono">{result.pendingHandover.to_phone}</span>
                        {result.pendingHandover.is_final ? " (final delivery)" : ""}, expires{" "}
                        {formatDate(result.pendingHandover.expires_at)}
                      </dd>
                    </div>
                  )}
                </dl>
              </section>

              <section className="card">
                <h2>Custody timeline</h2>
                <p className="muted small" style={{ marginBottom: 22 }}>
                  Append-only events, each hash-linked to the one before it.
                </p>
                <div className="timeline">
                  {(result.timeline ?? []).map((event) => (
                    <div
                      className={`timeline-item ${event.event_type === "flagged" ? "flag" : event.confirmation_status === "pending" ? "pending" : ""}`}
                      key={event.sequence}
                    >
                      <span className="timeline-dot" aria-hidden="true" />
                      <div className="timeline-body">
                        <strong>#{event.sequence} · {eventLabel(event.event_type)}</strong>
                        <div className="timeline-meta">
                          {formatDate(event.created_at)}
                          {event.from_phone !== "—" && event.to_phone !== "—" && event.from_phone !== event.to_phone && (
                            <> · <span className="mono">{event.from_phone}</span> → <span className="mono">{event.to_phone}</span></>
                          )}
                          {" · "}{statusLabel(event.confirmation_status)}
                        </div>
                        <div className="hash-line mono">
                          hash {shortHash(event.event_hash)} · prev {shortHash(event.prev_hash)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                {(result.legacyHandoffs ?? []).length > 0 && (
                  <div style={{ marginTop: 26 }}>
                    <h3>Logged handoff evidence</h3>
                    <p className="muted small" style={{ margin: "6px 0 14px" }}>
                      From the public handoffs view: exact coordinates and photo links are
                      publicly visible by design of the base schema.
                    </p>
                    <div className="stack" style={{ gap: 10 }}>
                      {(result.legacyHandoffs ?? []).map((handoff, index) => (
                        <div key={index} style={{ display: "flex", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }}>
                          <span className="small">
                            <span className="mono">{handoff.handler_masked}</span> ·{" "}
                            {handoff.location_lat}, {handoff.location_lng} · {formatDate(handoff.created_at)}
                          </span>
                          <a className="btn btn-secondary btn-small" href={handoff.photo_url} target="_blank" rel="noreferrer">
                            View photo
                          </a>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <p className="muted small" style={{ marginTop: 22 }}>
                  {result.disclaimer ||
                    "Hash verification proves the digital record is unaltered; it does not by itself prove the physical item is authentic."}
                </p>
              </section>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
