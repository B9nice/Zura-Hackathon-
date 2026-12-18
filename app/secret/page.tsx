"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import BackButton from "@/components/BackButton";
import QRCode from "qrcode";
import { Logo } from "@/components/ui";

/**
 * Prova Secret QR.
 * Sender types a secret text or picks an image/file. It is encrypted in
 * this browser (AES-GCM). Text secrets travel inside the QR code itself;
 * files are uploaded as ciphertext only. The key lives in the QR link's
 * #fragment, which is never sent to any server. Receiver scans the QR,
 * enters the PIN if one was set, and sees the secret.
 */

function b64url(bytes: Uint8Array): string {
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(s: string): Uint8Array {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
async function keyFromPin(pin: string, salt: Uint8Array): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as BufferSource, iterations: 120_000, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
  );
}

type Payload = {
  v: 1;
  kind: "text" | "file" | "files";
  name?: string;
  type?: string;
  pin: boolean;
  salt: string;
  iv: string;
  key?: string; // only when no PIN
  data?: string; // ciphertext for text
  msg?: string; // encrypted secret message sent together with files
  url?: string; // ciphertext download for file
  files?: { name: string; type: string; url: string; iv: string }[];
};

export default function SecretPage() {
  const [mode, setMode] = useState<"create" | "view">("create");
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [pin, setPin] = useState("");
  const [qr, setQr] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [payload, setPayload] = useState<Payload | null>(null);
  const [viewPin, setViewPin] = useState("");
  const [revealed, setRevealed] = useState("");
  const [revealedUrl, setRevealedUrl] = useState("");
  const [revealedFiles, setRevealedFiles] = useState<{ name: string; type: string; url: string }[]>([]);
  const [recording, setRecording] = useState(false);
  const [voiceUrl, setVoiceUrl] = useState("");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  async function toggleRecord() {
    if (recording) { recorderRef.current?.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => { if (e.data.size) chunksRef.current.push(e.data); };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        const type = rec.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type });
        const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
        const voiceFile = new File([blob], `voice-message.${ext}`, { type });
        setFiles((prev) => [...prev.filter((f) => !f.name.startsWith("voice-message")), voiceFile]);
        setVoiceUrl(URL.createObjectURL(blob));
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setError("Microphone permission was blocked. Allow microphone access to record a voice message.");
    }
  }

  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) {
      try {
        setPayload(JSON.parse(new TextDecoder().decode(fromB64url(hash))) as Payload);
        setMode("view");
      } catch { /* ignore */ }
    }
  }, []);

  async function create() {
    setError(""); setBusy(true); setQr(""); setLink("");
    try {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      let key: CryptoKey; let rawKey: string | undefined;
      if (pin) {
        key = await keyFromPin(pin, salt);
      } else {
        key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
        rawKey = b64url(new Uint8Array(await crypto.subtle.exportKey("raw", key)));
      }
      const base: Payload = {
        v: 1, kind: files.length > 1 ? "files" : files.length === 1 ? "file" : "text",
        pin: Boolean(pin), salt: b64url(salt), iv: b64url(iv), key: rawKey,
        name: files[0]?.name, type: files[0]?.type,
      };
      if (files.length) {
        const total = files.reduce((a, f) => a + f.size, 0);
        if (total > 25 * 1024 * 1024) throw new Error("All files together must be 25 MB or smaller.");
        base.files = [];
        for (const f of files) {
          if (f.size > 8 * 1024 * 1024) throw new Error(`"${f.name}" is bigger than 8 MB.`);
          const fiv = crypto.getRandomValues(new Uint8Array(12));
          const cipher = new Uint8Array(await crypto.subtle.encrypt(
            { name: "AES-GCM", iv: fiv as BufferSource }, key, await f.arrayBuffer(),
          ));
          let bin = "";
          cipher.forEach((b) => (bin += String.fromCharCode(b)));
          const res = await fetch("/api/secret", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ciphertext: btoa(bin) }),
          });
          const out = await res.json();
          if (!res.ok) throw new Error(out.error || "Upload failed");
          base.files.push({ name: f.name, type: f.type, url: out.url, iv: b64url(fiv) });
        }
        base.url = base.files[0].url;
        if (text.trim()) {
          const mc = new Uint8Array(await crypto.subtle.encrypt(
            { name: "AES-GCM", iv: iv as BufferSource }, key, new TextEncoder().encode(text),
          ));
          base.msg = b64url(mc);
        }
      } else {
        if (!text.trim()) throw new Error("Type your secret text, or choose files.");
        if (text.length > 900) throw new Error("Secret text is too long for one QR code (max about 900 characters). Send it as a file instead.");
        const cipher = new Uint8Array(await crypto.subtle.encrypt(
          { name: "AES-GCM", iv: iv as BufferSource }, key, new TextEncoder().encode(text),
        ));
        base.data = b64url(cipher);
      }
      const encoded = b64url(new TextEncoder().encode(JSON.stringify(base)));
      const url = `${window.location.origin}/secret#${encoded}`;
      setLink(url);
      setQr(await QRCode.toDataURL(url, { width: 640, margin: 2, errorCorrectionLevel: "M" }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally { setBusy(false); }
  }

  async function reveal() {
    if (!payload) return;
    setError(""); setBusy(true);
    try {
      const salt = fromB64url(payload.salt);
      const iv = fromB64url(payload.iv);
      const key = payload.pin
        ? await keyFromPin(viewPin, salt)
        : await crypto.subtle.importKey("raw", fromB64url(payload.key!) as BufferSource, "AES-GCM", false, ["decrypt"]);
      if (payload.kind === "files" && payload.files) {
        const out: { name: string; type: string; url: string }[] = [];
        for (const f of payload.files) {
          const res = await fetch(f.url);
          if (!res.ok) throw new Error("Could not download a secret file.");
          const cipher = new Uint8Array(await res.arrayBuffer());
          const plain = await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: fromB64url(f.iv) as BufferSource }, key, cipher as BufferSource,
          );
          out.push({ name: f.name, type: f.type, url: URL.createObjectURL(new Blob([plain], { type: f.type || "application/octet-stream" })) });
        }
        setRevealedFiles(out);
        if (payload.msg) {
          const mp = await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: iv as BufferSource }, key, fromB64url(payload.msg) as BufferSource,
          );
          setRevealed(new TextDecoder().decode(mp));
        }
      } else {
        let cipher: Uint8Array;
        const singleIv = payload.files?.[0] ? fromB64url(payload.files[0].iv) : iv;
        if (payload.kind === "file") {
          const res = await fetch(payload.url!);
          if (!res.ok) throw new Error("Could not download the secret file.");
          cipher = new Uint8Array(await res.arrayBuffer());
        } else {
          cipher = fromB64url(payload.data!);
        }
        const plain = await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: singleIv as BufferSource }, key, cipher as BufferSource,
        );
        if (payload.kind === "file") {
          const blob = new Blob([plain], { type: payload.type || "application/octet-stream" });
          setRevealedUrl(URL.createObjectURL(blob));
          if (payload.msg) {
            const mp = await crypto.subtle.decrypt(
              { name: "AES-GCM", iv: iv as BufferSource }, key, fromB64url(payload.msg) as BufferSource,
            );
            setRevealed(new TextDecoder().decode(mp));
          }
        } else {
          setRevealed(new TextDecoder().decode(plain));
        }
      }
    } catch {
      setError(payload.pin ? "Wrong PIN, or this QR code is damaged." : "This QR code could not be opened.");
    } finally { setBusy(false); }
  }

  return (
    <main className="secret-wrap">
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}><BackButton /><Link href="/" aria-label="Prova home"><Logo /></Link></div>
      <div className="secret-head">
        <div className="eyebrow">Prova Secret QR</div>
        <h1>Send a secret as a QR code 🔐</h1>
        <div className="secret-card" style={{ marginBottom: 16 }}>
          <strong>🛡️ Seal a real exam paper, document or product</strong>
          <p className="muted small">Upload the actual file/photo and Prova creates a chain ID + QR, fingerprints the exact file, and tracks handovers and scans to the receiver.</p>
          <Link className="btn btn-primary" href="/seal">Upload &amp; create chain ID</Link>
        </div>
        <p>Your message, photos and videos are locked on your phone. Only the person who scans the QR{mode === "create" ? " and knows the PIN" : ""} can open them.</p>
      </div>
      <div className="secret-steps">
        <span><b>1</b> Write or attach</span><span><b>2</b> Set a PIN</span><span><b>3</b> Send the QR</span>
      </div>

      {error && <div className="secret-error" role="alert">{error}</div>}

      {mode === "create" && (
        <div className="secret-card">
          <div className="secret-field">
            <label>Secret message</label>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4}
              placeholder="Type the secret message here…" />
          </div>
          <div className="secret-divider">and / or attach files</div>
          <div className="secret-field">
            <label>Photos, videos or files</label>
            <input type="file" multiple accept="image/*,video/*,.pdf,.doc,.docx,.zip" onChange={(e) => setFiles(Array.from(e.target.files ?? []))} style={{ width: "100%" }} />
            <small>Many at once is fine — each max 8 MB, 25 MB total. They all go into ONE QR code.</small>
            {files.length > 0 && <small>{files.length} file(s) selected ✓</small>}
          </div>
          <div className="secret-field">
            <label>Voice message 🎙️</label>
            <button type="button" className="btn btn-secondary" onClick={toggleRecord}>
              {recording ? "⏹ Stop recording" : "🎙️ Record voice message"}
            </button>
            {recording && <small>Recording… tap stop when you finish.</small>}
            {voiceUrl && !recording && (
              <>
                <audio src={voiceUrl} controls style={{ width: "100%" }} />
                <small>Voice message added ✓ It will be locked inside the QR code.</small>
              </>
            )}
          </div>
          <div className="secret-field">
            <label>PIN (recommended)</label>
            <input value={pin} onChange={(e) => setPin(e.target.value)} inputMode="numeric"
              placeholder="e.g. 4829" />
            <small>Tell the receiver this PIN separately.</small>
          </div>
          <button className="btn btn-primary" onClick={create} disabled={busy}>
            {busy ? "Locking your secret…" : "Create secret QR code"}
          </button>
          {qr && (
            <div className="secret-qr">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="Prova secret QR code" style={{ width: 280, maxWidth: "80vw", borderRadius: 16, background: "#fff", padding: 10 }} />
              <p>Send this QR image to the receiver. They scan it{pin ? ", enter the PIN," : ""} and see your secret.</p>
              <p style={{ wordBreak: "break-all", fontSize: 12, opacity: 0.75 }}>{link}</p>
            </div>
          )}
        </div>
      )}

      {mode === "view" && payload && (
        <div className="secret-card">
          <p>You received a Prova secret{payload.kind === "files" ? ` bundle of ${payload.files?.length ?? 0} files` : payload.kind === "file" ? ` file (${payload.name ?? "file"})` : " message"}.</p>
          {payload.pin && !revealed && !revealedUrl && revealedFiles.length === 0 && (
            <label>
              Enter the PIN the sender gave you
              <input value={viewPin} onChange={(e) => setViewPin(e.target.value)} inputMode="numeric" style={{ width: "100%" }} />
            </label>
          )}
          {!revealed && !revealedUrl && revealedFiles.length === 0 && (
            <button className="btn btn-primary" onClick={reveal} disabled={busy}>
              {busy ? "Opening…" : "Open secret"}
            </button>
          )}
          {revealed && (
            <div className="card" style={{ padding: 18 }}><div className="eyebrow">Secret message</div><div style={{ whiteSpace: "pre-wrap" }}>{revealed}</div></div>
          )}
          {revealedUrl && payload.type?.startsWith("image/") && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={revealedUrl} alt={payload.name ?? "Secret image"} style={{ maxWidth: "100%", maxHeight: "55vh", objectFit: "contain", borderRadius: 16, margin: "0 auto" }} />
          )}
          {revealedUrl && payload.type?.startsWith("audio/") && (
            <audio src={revealedUrl} controls style={{ width: "100%" }} />
          )}
          {revealedUrl && payload.type?.startsWith("video/") && (
            <video src={revealedUrl} controls playsInline style={{ maxWidth: "100%", borderRadius: 16 }} />
          )}
          {revealedUrl && (
            <a className="btn btn-primary" href={revealedUrl} download={payload.name ?? "prova-secret"}>
              Download {payload.name ?? "file"}
            </a>
          )}
          {revealedFiles.map((f) => (
            <div key={f.name} style={{ display: "grid", gap: 8 }}>
              {f.type.startsWith("image/") && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={f.url} alt={f.name} style={{ maxWidth: "100%", maxHeight: "55vh", objectFit: "contain", borderRadius: 16, margin: "0 auto" }} />
              )}
              {f.type.startsWith("audio/") && (
                <audio src={f.url} controls style={{ width: "100%" }} />
              )}
              {f.type.startsWith("video/") && (
                <video src={f.url} controls playsInline style={{ maxWidth: "100%", maxHeight: "55vh", borderRadius: 16, margin: "0 auto" }} />
              )}
              <a className="btn btn-secondary" href={f.url} download={f.name}>Download {f.name}</a>
            </div>
          ))}
          <Link href="/secret" onClick={() => { setMode("create"); setPayload(null); }}>
            Create your own secret QR →
          </Link>
        </div>
      )}
    </main>
  );
}
