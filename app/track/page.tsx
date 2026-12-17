"use client";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Logo } from "@/components/ui";
import LanguageSwitcher from "@/components/LanguageSwitcher";

type Result = {
  exists: boolean;
  chain?: { chain_code: string; item_description: string; origin_location: string; destination_location: string; status: string; current_custodian: string; is_flagged: boolean; created_at: string; completed_at: string | null };
  missing?: boolean; missingReason?: string | null;
  details?: { receiver_name: string | null; receiver_phone: string; transporter_name: string | null; transporter_phone: string; vehicle_details: string | null };
  pendingHandover?: { to_phone: string; expires_at: string } | null;
  timeline?: { sequence: number; event_type: string; confirmation_status: string; from_phone: string; to_phone: string; created_at: string }[];
};

function TrackInner() {
  const params = useSearchParams();
  const [code, setCode] = useState(params.get("code") ?? "");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function search(c: string) {
    const normalized = c.trim().toUpperCase();
    if (!/^[A-Z]{2}-\d{4}-[A-Z]{2}$/.test(normalized)) { setError("Enter a chain ID like BS-6053-FH."); return; }
    setBusy(true); setError(""); setResult(null);
    try {
      const res = await fetch(`/api/track/${encodeURIComponent(normalized)}`);
      const data = (await res.json()) as Result;
      setResult(data);
    } catch { setError("Tracking search failed. Try again."); }
    finally { setBusy(false); }
  }
  useEffect(() => { const c = params.get("code"); if (c) void search(c); /* eslint-disable-next-line */ }, []);
  function onSubmit(e: FormEvent) { e.preventDefault(); void search(code); }

  return (
    <main className="secret-wrap">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}><Link href="/" aria-label="Prova home"><Logo /></Link><LanguageSwitcher /></div>
      <div className="secret-head">
        <div className="eyebrow">Track by chain ID</div>
        <h1>Trace files &amp; goods 🔎</h1>
        <p>Enter the chain ID to see where an item is, who has it, and whether it has gone missing. Searching here does not count as a QR scan.</p>
      </div>
      <form className="secret-card" onSubmit={onSubmit}>
        <div className="secret-field">
          <label>Chain ID</label>
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. BS-6053-FH" className="mono" />
        </div>
        <button className="btn btn-primary" disabled={busy}>{busy ? "Tracing…" : "Trace this chain"}</button>
      </form>
      {error && <div className="secret-error" role="alert" style={{ marginTop: 16 }}>{error}</div>}
      {result && !result.exists && (
        <div className="secret-card" style={{ marginTop: 16 }}>
          <strong>❌ No chain found with that ID.</strong>
          <p className="muted small">Check the ID on the label. If goods were sent with this ID, they were never registered — investigate.</p>
        </div>
      )}
      {result?.exists && result.chain && (
        <div className="secret-card" style={{ marginTop: 16 }}>
          {result.missing && (
            <div className="secret-error">⚠️ <strong>Possibly missing:</strong> {result.missingReason}</div>
          )}
          <h2>{result.chain.item_description}</h2>
          <p className="muted">{result.chain.origin_location} → {result.chain.destination_location}</p>
          <p>Status: <strong>{result.chain.status === "completed" ? "Delivered ✅" : "In transit"}</strong>
            {result.chain.is_flagged ? " · ⚠️ Flagged" : ""}</p>
          <p>Current custodian: <strong>{result.chain.current_custodian}</strong></p>
          {result.details?.receiver_name && <p>Meant for: <strong>{result.details.receiver_name}</strong> ({result.details.receiver_phone})</p>}
          {result.details?.transporter_name && <p>Transporter / rider: <strong>{result.details.transporter_name}</strong> ({result.details.transporter_phone})</p>}
          {result.details?.vehicle_details && <p>Vehicle: <strong>{result.details.vehicle_details}</strong></p>}
          {result.pendingHandover && <p>Awaiting confirmation from {result.pendingHandover.to_phone} (expires {new Date(result.pendingHandover.expires_at).toLocaleString()}).</p>}
          <div className="secret-divider">journey</div>
          {(result.timeline ?? []).map((e) => (
            <p key={e.sequence} className="small">
              <strong>{e.sequence}.</strong> {e.event_type.replace(/_/g, " ")} — {e.from_phone} → {e.to_phone}
              <br /><span className="muted">{new Date(e.created_at).toLocaleString()}</span>
            </p>
          ))}
        </div>
      )}
    </main>
  );
}
export default function TrackPage() {
  return <Suspense><TrackInner /></Suspense>;
}
