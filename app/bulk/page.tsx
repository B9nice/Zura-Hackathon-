"use client";
import { useEffect, useState, type FormEvent } from "react";
import Shell from "@/components/Shell";
import DownloadQrLabel from "@/components/DownloadQrLabel";
import { ErrorNotice, PageHeader } from "@/components/ui";
import { apiJson } from "@/lib/supabase-browser";
import type { Chain } from "@/lib/types";

export default function BulkPage() {
  const [items, setItems] = useState("WAEC Maths Exam Questions\nWAEC English Exam Questions\nWAEC Physics Exam Questions");
  const [origin, setOrigin] = useState("WAEC Office");
  const [destination, setDestination] = useState("Hall B");
  const [senderPhone, setSenderPhone] = useState("");
  const [maxScans, setMaxScans] = useState("1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<Chain[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [showDocument, setShowDocument] = useState(false);
  const [history, setHistory] = useState<Chain[]>([]);
  const [batchLabel, setBatchLabel] = useState("");
  const [historySearch, setHistorySearch] = useState("");
  useEffect(() => {
    apiJson<{ chains: Chain[] }>("/api/chains")
      .then((r) => setHistory(r.chains.slice(0, 50)))
      .catch(() => {});
  }, [created.length]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setCreated([]);
    const lines = items.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 100);
    if (!files.length && !lines.length) { setError("Upload exam paper files, or add at least one exam paper name per line."); setBusy(false); return; }
    const out: Chain[] = [];
    try {
      if (files.length) {
        for (let i = 0; i < files.length; i += 1) {
          const file = files[i];
          const baseTitle = lines[i] || file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
          const title = batchLabel.trim() ? `[${batchLabel.trim()}] ${baseTitle}` : baseTitle;
          const form = new FormData();
          form.set("file", file); form.set("item", title); form.set("origin", origin);
          form.set("destination", destination); form.set("senderPhone", senderPhone);
          form.set("maxScans", maxScans); form.set("showDocument", String(showDocument));
          const res = await fetch("/api/seal", { method: "POST", body: form });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || `Could not seal ${file.name}`);
          out.push(data.chain); setCreated([...out]);
        }
      } else {
        for (const rawItem of lines) {
          const item = batchLabel.trim() ? `[${batchLabel.trim()}] ${rawItem}` : rawItem;
          const r = await apiJson<{ chain: Chain }>("/api/chains", {
            method: "POST",
            body: JSON.stringify({ item, origin, destination, senderPhone, maxScans: maxScans === "unlimited" ? null : Number(maxScans) }),
          });
          out.push(r.chain); setCreated([...out]);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk registration failed part-way.");
    } finally { setBusy(false); }
  }

  return (
    <Shell>
      <PageHeader eyebrow="Bulk send" title="Send many exam papers at once"
        description="Upload many real exam paper images/PDFs at once. Prova seals each file, creates a separate chain code and QR label for each pack, all going to the same destination." />
      {error && <ErrorNotice message={error} />}
      <form className="card" onSubmit={onSubmit}>
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="batchlabel">Batch label (so you find these QR codes later in history)</label>
            <input id="batchlabel" value={batchLabel} onChange={(e) => setBatchLabel(e.target.value)} placeholder="e.g. WAEC 2026 - Hall B - Morning" />
            <span className="hint">Label go show for every pack name in history, e.g. [WAEC 2026 - Hall B] WAEC Maths.</span>
          </div>
          <div className="field full">
            <label htmlFor="bulkfiles">Upload exam papers (images/PDFs, many at once)</label>
            <input id="bulkfiles" type="file" accept="image/*,application/pdf" multiple
              onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, 100))} />
            <label style={{ display: "flex", gap: 12, alignItems: "center", margin: "14px 0", padding: "14px 16px", border: "2px solid #b6e61e", borderRadius: 14, background: showDocument ? "rgba(182,230,30,0.16)" : "rgba(182,230,30,0.06)", cursor: "pointer" }}>
                <input type="checkbox" checked={showDocument} onChange={(e) => setShowDocument(e.target.checked)} style={{ width: 26, height: 26, accentColor: "#b6e61e", flexShrink: 0 }} />
                <span style={{ fontWeight: 800, fontSize: 16 }}>👁️ Show document image when QR is scanned
                  <span style={{ display: "block", fontWeight: 400, fontSize: 13, opacity: 0.85, marginTop: 4 }}>{showDocument ? "ON: scanner will see full image and can download/print it." : "OFF: private seal, fingerprint only. Turn ON if scanner should view/download/print the paper."}</span>
                </span>
              </label>
              <span className="hint">Each file becomes its own sealed pack with chain ID + QR. Prova fingerprints each exact file; originals are not stored publicly.</span>
            {files.length > 0 && <span className="muted small">{files.length} file(s) selected: {files.map((f) => f.name).join(", ")}</span>}
          </div>
          <div className="field full">
            <label htmlFor="items">Exam paper names / captions (one per line, optional if uploading)</label>
            <textarea id="items" rows={8} value={items} onChange={(e) => setItems(e.target.value)} />
          </div>
          <div className="field"><label>From</label><input required value={origin} onChange={(e) => setOrigin(e.target.value)} /></div>
          <div className="field"><label>To (destination)</label><input required value={destination} onChange={(e) => setDestination(e.target.value)} /></div>
          <div className="field"><label>Sender phone</label><input value={senderPhone} onChange={(e) => setSenderPhone(e.target.value)} placeholder="+234..." /></div>
          <div className="field"><label>QR scans allowed per pack (organiser chooses)</label>
            <select value={maxScans} onChange={(e) => setMaxScans(e.target.value)}>
              <option value="1">1 scan only</option><option value="2">2 scans</option>
              <option value="3">3 scans</option><option value="5">5 scans</option>
              <option value="10">10 scans</option><option value="unlimited">Unlimited</option>
            </select>
          </div>
        </div>
        <button className="btn btn-primary" disabled={busy} style={{ marginTop: 16 }}>
          {busy ? `Creating chains… (${created.length} done)` : "Create all chains + QR codes"}
        </button>
      </form>
      {history.length > 0 && (
        <section style={{ marginTop: 28 }}>
          <h2>Recent bulk / exam packs history</h2>
          <p className="muted small">Newest first, with date &amp; time created. Search by batch label, exam name or chain ID — no need scan to find your QR.</p>
          <input value={historySearch} onChange={(e) => setHistorySearch(e.target.value)} placeholder="Search history: label, Maths, GX-8942…" style={{ width: "100%", marginTop: 10 }} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(180px,1fr))", gap: 16, marginTop: 14 }}>
            {history.filter((c) => !historySearch.trim() || `${c.chain_code} ${c.item_description} ${c.origin_location} ${c.destination_location}`.toLowerCase().includes(historySearch.trim().toLowerCase())).map((c) => (
              <div key={c.chain_code} className="card" style={{ textAlign: "center", padding: 14 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/qr/${c.chain_code}`} alt={`QR for ${c.chain_code}`} style={{ width: 140, background: "#fff", borderRadius: 10, padding: 6 }} />
                <div style={{ fontWeight: 800, marginTop: 8 }}>{c.chain_code}</div>
                <div style={{ fontSize: 13, opacity: 0.85 }}>{c.item_description}</div>
                <div style={{ fontSize: 12, opacity: 0.7 }}>{c.origin_location} → {c.destination_location}</div>
                <div style={{ fontSize: 12, opacity: 0.85, margin: "6px 0 10px" }}>🕐 {new Date(c.created_at).toLocaleString("en-NG", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })}</div>
                <DownloadQrLabel code={c.chain_code} item={c.item_description} origin={c.origin_location} destination={c.destination_location} />
              </div>
            ))}
          </div>
        </section>
      )}
      {created.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(180px,1fr))", gap: 16, marginTop: 20 }}>
          {created.map((c) => (
            <div key={c.chain_code} className="card" style={{ textAlign: "center", padding: 14 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/qr/${c.chain_code}`} alt={`QR for ${c.chain_code}`} style={{ width: 140, background: "#fff", borderRadius: 10, padding: 6 }} />
              <div style={{ fontWeight: 800, marginTop: 8 }}>{c.chain_code}</div>
              <div style={{ fontSize: 13, opacity: 0.85 }}>{c.item_description}</div>
              <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 10 }}>{c.origin_location} → {c.destination_location}</div>
              <DownloadQrLabel code={c.chain_code} item={c.item_description} origin={c.origin_location} destination={c.destination_location} />
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}
