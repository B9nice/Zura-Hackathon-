"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import Shell from "@/components/Shell";
import DownloadQrLabel from "@/components/DownloadQrLabel";
import { ErrorNotice, PageHeader, StatusPill } from "@/components/ui";
import { apiJson } from "@/lib/supabase-browser";
import type { Chain } from "@/lib/types";

export default function RegisterPage() {
  const [item, setItem] = useState("");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [senderPhone, setSenderPhone] = useState("");
  const [receiverName, setReceiverName] = useState("");
  const [receiverPhone, setReceiverPhone] = useState("");
  const [transporterName, setTransporterName] = useState("");
  const [transporterPhone, setTransporterPhone] = useState("");
  const [vehicleDetails, setVehicleDetails] = useState("");
  const [maxScans, setMaxScans] = useState("1");
  const [file, setFile] = useState<File | null>(null);
  const [showDocument, setShowDocument] = useState(false);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<Chain | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setCreated(null);
    try {
      if (file) {
        const form = new FormData();
        form.set("file", file); form.set("item", item); form.set("origin", origin);
        form.set("destination", destination); form.set("senderPhone", senderPhone);
        form.set("receiverName", receiverName); form.set("receiverPhone", receiverPhone);
        form.set("transporterName", transporterName); form.set("transporterPhone", transporterPhone);
        form.set("vehicleDetails", vehicleDetails); form.set("maxScans", maxScans); form.set("showDocument", String(showDocument));
        const res = await fetch("/api/seal", { method: "POST", body: form });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not seal the document.");
        setCreated(data.chain);
      } else {
        const result = await apiJson<{ chain: Chain }>("/api/chains", {
          method: "POST",
          body: JSON.stringify({ item, origin, destination, senderPhone, receiverName, receiverPhone, transporterName, transporterPhone, vehicleDetails, maxScans: maxScans === "unlimited" ? null : Number(maxScans) }),
        });
        setCreated(result.chain);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not register the item.");
    } finally {
      setBusy(false);
    }
  }

  const verifyUrl = created
    ? `${typeof window !== "undefined" ? window.location.origin : ""}/verify/${created.chain_code}`
    : "";

  return (
    <Shell>
      <PageHeader
        eyebrow="New chain"
        title="Register a document or item"
        description="Create a custody chain and issue its unique code and QR verification label. The sender starts as the current custodian."
      />

      {error && <ErrorNotice message={error} />}

      <div className="detail-grid">
        <form className="card" onSubmit={onSubmit}>
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="docfile">Upload document / exam paper / product image (optional, recommended)</label>
              <input id="docfile" type="file" accept="image/*,application/pdf"
                onChange={(e) => { const f = e.target.files?.[0] ?? null; setFile(f); setPreview(f && f.type.startsWith("image/") ? URL.createObjectURL(f) : ""); }} />
              <label style={{ display: "flex", gap: 12, alignItems: "center", margin: "14px 0", padding: "14px 16px", border: "2px solid #b6e61e", borderRadius: 14, background: showDocument ? "rgba(182,230,30,0.16)" : "rgba(182,230,30,0.06)", cursor: "pointer" }}>
                <input type="checkbox" checked={showDocument} onChange={(e) => setShowDocument(e.target.checked)} style={{ width: 26, height: 26, accentColor: "#b6e61e", flexShrink: 0 }} />
                <span style={{ fontWeight: 800, fontSize: 16 }}>👁️ Show document image when QR is scanned
                  <span style={{ display: "block", fontWeight: 400, fontSize: 13, opacity: 0.85, marginTop: 4 }}>{showDocument ? "ON: scanner will see full image and can download/print it." : "OFF: private seal, fingerprint only. Turn ON if scanner should view/download/print the paper."}</span>
                </span>
              </label>
              <span className="hint">Prova fingerprints the exact file (SHA-256) and seals it to this chain. The original is not stored publicly, so exam questions cannot leak.</span>
              {preview && /* eslint-disable-next-line @next/next/no-img-element */ <img src={preview} alt="Document preview" style={{ maxWidth: "100%", maxHeight: 260, objectFit: "contain", borderRadius: 12, marginTop: 8 }} />}
              {file && <span className="muted small">{file.name} · {(file.size / 1024).toFixed(0)} KB</span>}
            </div>
            <div className="field full">
              <label htmlFor="item">Item description</label>
              <input id="item" required maxLength={200} value={item} onChange={(e) => setItem(e.target.value)} placeholder="e.g. Dell XPS 15 laptop, serial ending 4821" />
            </div>
            <div className="field">
              <label htmlFor="origin">Origin</label>
              <input id="origin" required maxLength={120} value={origin} onChange={(e) => setOrigin(e.target.value)} placeholder="Lagos" />
            </div>
            <div className="field">
              <label htmlFor="destination">Destination</label>
              <input id="destination" required maxLength={120} value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Abuja" />
            </div>
            <div className="field">
              <label htmlFor="receiverName">Receiver name (who it is meant for)</label>
              <input id="receiverName" value={receiverName} onChange={(e) => setReceiverName(e.target.value)} placeholder="e.g. Mrs Adebayo, Hall B invigilator" />
            </div>
            <div className="field">
              <label htmlFor="receiverPhone">Receiver phone</label>
              <input id="receiverPhone" value={receiverPhone} onChange={(e) => setReceiverPhone(e.target.value)} placeholder="+234..." inputMode="tel" />
            </div>
            <div className="field">
              <label htmlFor="transporterName">Transporter / dispatch rider name</label>
              <input id="transporterName" value={transporterName} onChange={(e) => setTransporterName(e.target.value)} placeholder="e.g. Musa (dispatch rider)" />
            </div>
            <div className="field">
              <label htmlFor="transporterPhone">Transporter phone</label>
              <input id="transporterPhone" value={transporterPhone} onChange={(e) => setTransporterPhone(e.target.value)} placeholder="+234..." inputMode="tel" />
            </div>
            <div className="field full">
              <label htmlFor="vehicle">Vehicle details</label>
              <input id="vehicle" value={vehicleDetails} onChange={(e) => setVehicleDetails(e.target.value)} placeholder="e.g. Bajaj motorcycle, plate KJA-482-XK, red box" />
            </div>
            <div className="field">
              <label htmlFor="maxScans">QR scan allowance (organiser chooses)</label>
              <select id="maxScans" value={maxScans} onChange={(e) => setMaxScans(e.target.value)}>
                <option value="1">1 scan only (exam packs)</option>
                <option value="2">2 scans</option>
                <option value="3">3 scans</option>
                <option value="5">5 scans</option>
                <option value="10">10 scans</option>
                <option value="unlimited">Unlimited scans</option>
              </select>
              <span className="muted small">Scans beyond this limit are flagged as possible tampering.</span>
            </div>
            <div className="field full">
              <label htmlFor="sender">Sender WhatsApp number</label>
              <input id="sender" required value={senderPhone} onChange={(e) => setSenderPhone(e.target.value)} placeholder="+2349021656019" inputMode="tel" />
              <span className="hint">International format preferred. Nigerian local format (0902…) is also accepted and normalised.</span>
            </div>
          </div>
          <div className="inline-actions">
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? "Creating chain…" : "Create chain & issue code"}
            </button>
          </div>
          <p className="muted small" style={{ marginTop: 16 }}>
            Prefer WhatsApp? The same chain can be created by sending{" "}
            <code>NEW CHAIN: {item || "Laptop"} FROM {origin || "Lagos"} TO {destination || "Abuja"}</code>{" "}
            once the Twilio webhook is connected — or rehearse it now in the{" "}
            <Link href="/simulator">simulator</Link>.
          </p>
        </form>

        <section className="card qr-box" aria-live="polite">
          {created ? (
            <>
              <p className="eyebrow">Chain created</p>
              <div className="chain-code" style={{ fontSize: "1.7rem" }}>{created.chain_code}</div>
              <p className="muted" style={{ margin: "8px 0 18px" }}>
                {created.item_description} · {created.origin_location} → {created.destination_location}
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/qr/${created.chain_code}`} alt={`QR code linking to public verification for ${created.chain_code}`} />
              <p className="muted small" style={{ marginTop: 14 }}>
                Print or attach this QR label to the item. Scanning opens the public verification page.
              </p>
              <div style={{ marginTop: 12 }}>
                <StatusPill status={created.status} flagged={created.is_flagged} />
              </div>
              <div className="inline-actions" style={{ justifyContent: "center" }}>
                <Link className="btn btn-primary btn-small" href={`/chains/${created.chain_code}`}>Open chain details</Link>
                <a className="btn btn-secondary btn-small" href={verifyUrl} target="_blank" rel="noreferrer">Public verify page</a>
                <DownloadQrLabel code={created.chain_code} item={created.item_description} origin={created.origin_location} destination={created.destination_location} />
              </div>
            </>
          ) : (
            <>
              <div className="empty-icon" aria-hidden="true">▦</div>
              <h2>Your QR label appears here</h2>
              <p className="muted" style={{ marginTop: 10 }}>
                After registration you will get the chain code, a downloadable QR code, and the
                public verification link for judges, receivers and auditors.
              </p>
            </>
          )}
        </section>
      </div>
    </Shell>
  );
}
