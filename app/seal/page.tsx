"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Logo } from "@/components/ui";
import DownloadQrLabel from "@/components/DownloadQrLabel";

interface SealResult {
  chain: { chain_code: string; item_description: string; origin_location: string; destination_location: string };
  fileHash: string; verifyUrl: string; trackUrl: string; qrUrl: string;
}

export default function SealPage() {
  const [file, setFile] = useState<File | null>(null);
  const [showDocument, setShowDocument] = useState(false);
  const [preview, setPreview] = useState("");
  const [item, setItem] = useState("WAEC Mathematics Exam Questions");
  const [origin, setOrigin] = useState("WAEC Office");
  const [destination, setDestination] = useState("Hall B");
  const [senderPhone, setSenderPhone] = useState("");
  const [receiverName, setReceiverName] = useState("");
  const [receiverPhone, setReceiverPhone] = useState("");
  const [maxScans, setMaxScans] = useState("1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<SealResult | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      if (!file) throw new Error("Upload the exam paper image, PDF or product photo first.");
      const form = new FormData();
      form.set("file", file); form.set("item", item); form.set("origin", origin);
      form.set("destination", destination); form.set("senderPhone", senderPhone);
      form.set("receiverName", receiverName); form.set("receiverPhone", receiverPhone);
      form.set("maxScans", maxScans); form.set("showDocument", String(showDocument));
      const res = await fetch("/api/seal", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sealing failed");
      setResult(data);
    } catch (err) { setError(err instanceof Error ? err.message : "Sealing failed"); }
    finally { setBusy(false); }
  }

  return (
    <main className="container" style={{ padding: "28px 18px 60px", maxWidth: 860 }}>
      <Link href="/" aria-label="Prova home"><Logo /></Link>
      <h1 style={{ marginTop: 22 }}>Seal a real document or product 🛡️</h1>
      <p className="muted">
        Upload the actual exam paper image/PDF or product photo. Prova fingerprints the exact file,
        creates a <strong>chain ID + QR code</strong>, and monitors handovers and scans from sender to receiver.
        The original file is not stored publicly, so exam questions cannot leak from Prova.
      </p>
      {error && <section className="notice notice-error" role="alert"><div><strong>Problem.</strong><p>{error}</p></div></section>}
      {!result ? (
        <form className="card" onSubmit={onSubmit} style={{ marginTop: 18 }}>
          <div className="form-grid">
            <div className="field full">
              <label>1. Upload exam paper / document / product photo</label>
              <input type="file" accept="image/*,application/pdf" required
                onChange={(e) => { const f = e.target.files?.[0] ?? null; setFile(f); setPreview(f && f.type.startsWith("image/") ? URL.createObjectURL(f) : ""); }} />
              {preview && /* eslint-disable-next-line @next/next/no-img-element */ <img src={preview} alt="Uploaded exam paper preview" style={{ maxWidth: "100%", maxHeight: 320, objectFit: "contain", borderRadius: 12, marginTop: 10 }} />}
              {file && <span className="muted small">{file.name} · {(file.size / 1024).toFixed(0)} KB</span>}
            </div>
            <label style={{ display: "flex", gap: 12, alignItems: "center", margin: "14px 0", padding: "14px 16px", border: "2px solid #b6e61e", borderRadius: 14, background: showDocument ? "rgba(182,230,30,0.16)" : "rgba(182,230,30,0.06)", cursor: "pointer" }}>
                <input type="checkbox" checked={showDocument} onChange={(e) => setShowDocument(e.target.checked)} style={{ width: 26, height: 26, accentColor: "#b6e61e", flexShrink: 0 }} />
                <span style={{ fontWeight: 800, fontSize: 16 }}>👁️ Show document image when QR is scanned
                  <span style={{ display: "block", fontWeight: 400, fontSize: 13, opacity: 0.85, marginTop: 4 }}>{showDocument ? "ON: scanner will see full image and can download/print it." : "OFF: private seal, fingerprint only. Turn ON if scanner should view/download/print the paper."}</span>
                </span>
              </label>
              <div className="field full"><label>2. What is it?</label><input required value={item} onChange={(e) => setItem(e.target.value)} /></div>
            <div className="field"><label>From</label><input required value={origin} onChange={(e) => setOrigin(e.target.value)} /></div>
            <div className="field"><label>To</label><input required value={destination} onChange={(e) => setDestination(e.target.value)} /></div>
            <div className="field"><label>Sender phone (WhatsApp)</label><input required value={senderPhone} onChange={(e) => setSenderPhone(e.target.value)} placeholder="+234..." /></div>
            <div className="field"><label>Receiver name</label><input value={receiverName} onChange={(e) => setReceiverName(e.target.value)} placeholder="e.g. Chief Invigilator, Hall B" /></div>
            <div className="field"><label>Receiver phone</label><input value={receiverPhone} onChange={(e) => setReceiverPhone(e.target.value)} placeholder="+234..." /></div>
            <div className="field"><label>QR scans allowed (organiser chooses)</label>
              <select value={maxScans} onChange={(e) => setMaxScans(e.target.value)}>
                <option value="1">1 scan only</option><option value="2">2 scans</option>
                <option value="3">3 scans</option><option value="5">5 scans</option>
                <option value="10">10 scans</option><option value="unlimited">Unlimited</option>
              </select>
            </div>
          </div>
          <button className="btn btn-primary" disabled={busy} style={{ marginTop: 16 }}>
            {busy ? "Sealing…" : "Seal it & create chain ID + QR"}
          </button>
        </form>
      ) : (
        <section className="card" style={{ marginTop: 18, textAlign: "center" }}>
          <p className="eyebrow">✅ Sealed by Prova</p>
          <h2>{result.chain.item_description}</h2>
          <p className="muted">{result.chain.origin_location} → {result.chain.destination_location}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/qr/${result.chain.chain_code}`} alt={`Prova QR for ${result.chain.chain_code}`}
            style={{ width: 200, maxWidth: "70vw", background: "#fff", borderRadius: 14, padding: 10 }} />
          <div style={{ fontSize: 26, fontWeight: 900, letterSpacing: 1 }}>{result.chain.chain_code}</div>
          <p className="muted small" style={{ wordBreak: "break-all" }}>File fingerprint (SHA-256): {result.fileHash}</p>
          {preview && /* eslint-disable-next-line @next/next/no-img-element */ <img src={preview} alt="Sealed exam paper" style={{ maxWidth: "100%", maxHeight: 420, objectFit: "contain", borderRadius: 12 }} />}
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginTop: 16 }}>
            <DownloadQrLabel code={result.chain.chain_code} item={result.chain.item_description} origin={result.chain.origin_location} destination={result.chain.destination_location} />
            <a className="btn btn-primary" href={result.verifyUrl}>Open verify page</a>
            <a className="btn btn-secondary" href={`/track?code=${result.chain.chain_code}`}>Track chain</a>
            <button className="btn btn-secondary" onClick={() => window.print()}>Print sealed cover</button>
            <button className="btn btn-secondary" onClick={() => setResult(null)}>Seal another</button>
          </div>
          <p className="muted small">Print this QR cover and attach it to the physical pack, or send the chain ID on WhatsApp. Handovers: HANDOVER / CONFIRM with {result.chain.chain_code}.</p>
        </section>
      )}
      <p className="muted small" style={{ marginTop: 16 }}>
        Need to send the file itself secretly inside a QR instead? Use <Link href="/secret">Prova Secret QR</Link>.
      </p>
    </main>
  );
}
