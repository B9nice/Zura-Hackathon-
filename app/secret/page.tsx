"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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
  kind: "text" | "file";
  name?: string;
  type?: string;
  pin: boolean;
  salt: string;
  iv: string;
  key?: string; // only when no PIN
  data?: string; // ciphertext for text
  url?: string; // ciphertext download for file
};

export default function SecretPage() {
  const [mode, setMode] = useState<"create" | "view">("create");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [pin, setPin] = useState("");
  const [qr, setQr] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [payload, setPayload] = useState<Payload | null>(null);
  const [viewPin, setViewPin] = useState("");
  const [revealed, setRevealed] = useState("");
  const [revealedUrl, setRevealedUrl] = useState("");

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
        v: 1, kind: file ? "file" : "text", pin: Boolean(pin),
        salt: b64url(salt), iv: b64url(iv), key: rawKey,
        name: file?.name, type: file?.type,
      };
      if (file) {
        if (file.size > 8 * 1024 * 1024) throw new Error("File must be 8 MB or smaller.");
        const plain = await file.arrayBuffer();
        const cipher = new Uint8Array(
          await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, plain),
        );
        let bin = "";
        cipher.forEach((b) => (bin += String.fromCharCode(b)));
        const res = await fetch("/api/secret", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ciphertext: btoa(bin) }),
        });
        const out = await res.json();
        if (!res.ok) throw new Error(out.error || "Upload failed");
        base.url = out.url;
      } else {
        if (!text.trim()) throw new Error("Type your secret text, or choose a file.");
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
      let cipher: Uint8Array;
      if (payload.kind === "file") {
        const res = await fetch(payload.url!);
        if (!res.ok) throw new Error("Could not download the secret file.");
        cipher = new Uint8Array(await res.arrayBuffer());
      } else {
        cipher = fromB64url(payload.data!);
      }
      const plain = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: iv as BufferSource }, key, cipher as BufferSource,
      );
      if (payload.kind === "file") {
        const blob = new Blob([plain], { type: payload.type || "application/octet-stream" });
        setRevealedUrl(URL.createObjectURL(blob));
      } else {
        setRevealed(new TextDecoder().decode(plain));
      }
    } catch {
      setError(payload.pin ? "Wrong PIN, or this QR code is damaged." : "This QR code could not be opened.");
    } finally { setBusy(false); }
  }

  return (
    <main className="container" style={{ padding: "28px 0 60px", maxWidth: 720 }}>
      <Link href="/" aria-label="Prova home"><Logo /></Link>
      <h1 style={{ marginTop: 28 }}>Secret QR 🔐</h1>
      <p>
        Send a secret text, image or file as a QR code. It is locked (encrypted) on your
        phone before it leaves — only the person who scans the QR{mode === "create" ? " (and knows the PIN, if you set one)" : ""} can open it.
      </p>

      {error && <p role="alert" style={{ color: "#fda4af" }}>{error}</p>}

      {mode === "create" && (
        <div style={{ display: "grid", gap: 14, marginTop: 20 }}>
          <label>
            Secret text
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4}
              placeholder="Type the secret message here…" style={{ width: "100%" }} />
          </label>
          <label>
            …or send an image / file instead (max 8 MB)
            <input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} style={{ width: "100%" }} />
          </label>
          <label>
            PIN (optional, recommended) — tell the receiver this PIN separately
            <input value={pin} onChange={(e) => setPin(e.target.value)} inputMode="numeric"
              placeholder="e.g. 4829" style={{ width: "100%" }} />
          </label>
          <button className="btn btn-primary" onClick={create} disabled={busy}>
            {busy ? "Locking your secret…" : "Create secret QR code"}
          </button>
          {qr && (
            <div style={{ textAlign: "center" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="Prova secret QR code" style={{ width: 280, maxWidth: "80vw", borderRadius: 16, background: "#fff", padding: 10 }} />
              <p>Send this QR image to the receiver. They scan it{pin ? ", enter the PIN," : ""} and see your secret.</p>
              <p style={{ wordBreak: "break-all", fontSize: 12, opacity: 0.75 }}>{link}</p>
            </div>
          )}
        </div>
      )}

      {mode === "view" && payload && (
        <div style={{ display: "grid", gap: 14, marginTop: 20 }}>
          <p>You received a Prova secret{payload.kind === "file" ? ` file (${payload.name ?? "file"})` : " message"}.</p>
          {payload.pin && !revealed && !revealedUrl && (
            <label>
              Enter the PIN the sender gave you
              <input value={viewPin} onChange={(e) => setViewPin(e.target.value)} inputMode="numeric" style={{ width: "100%" }} />
            </label>
          )}
          {!revealed && !revealedUrl && (
            <button className="btn btn-primary" onClick={reveal} disabled={busy}>
              {busy ? "Opening…" : "Open secret"}
            </button>
          )}
          {revealed && (
            <div className="card" style={{ padding: 18, whiteSpace: "pre-wrap" }}>{revealed}</div>
          )}
          {revealedUrl && payload.type?.startsWith("image/") && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={revealedUrl} alt={payload.name ?? "Secret image"} style={{ maxWidth: "100%", borderRadius: 16 }} />
          )}
          {revealedUrl && payload.type?.startsWith("video/") && (
            <video src={revealedUrl} controls playsInline style={{ maxWidth: "100%", borderRadius: 16 }} />
          )}
          {revealedUrl && (
            <a className="btn btn-primary" href={revealedUrl} download={payload.name ?? "prova-secret"}>
              Download {payload.name ?? "file"}
            </a>
          )}
          <Link href="/secret" onClick={() => { setMode("create"); setPayload(null); }}>
            Create your own secret QR →
          </Link>
        </div>
      )}
    </main>
  );
}
