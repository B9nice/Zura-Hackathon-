"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import Shell from "@/components/Shell";
import { PageHeader } from "@/components/ui";

export default function VerificationCentrePage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const normalized = code.trim().toUpperCase();
    if (!/^[A-Z]{2}-\d{4}-[A-Z]{2}$/.test(normalized)) {
      setError("Enter a chain code in the format ZR-4829-XK.");
      return;
    }
    router.push(`/verify/${normalized}`);
  }

  return (
    <Shell>
      <PageHeader
        eyebrow="Verification centre"
        title="Verify a chain"
        description="Check existence, status, unresolved handovers and hash-chain integrity. The same page opens when a judge or receiver scans the QR label — no account needed."
      />
      <div className="grid-2">
        <form className="card" onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="code">Chain code</label>
            <input
              id="code"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder="ZR-4829-XK"
              autoComplete="off"
              className="mono"
            />
            <span className="hint">Printed on the item label and included in every WhatsApp confirmation.</span>
          </div>
          {error && <p style={{ color: "#ffb3bb", marginTop: 12 }}>{error}</p>}
          <div className="inline-actions">
            <button className="btn btn-primary" type="submit">Verify chain</button>
          </div>
        </form>

        <section className="card">
          <h2>What verification proves</h2>
          <div className="stack" style={{ gap: 12, marginTop: 14 }}>
            <p className="muted"><strong style={{ color: "var(--text)" }}>Record integrity.</strong> Every custody event hash is recomputed and linked to the previous event. Altered history fails.</p>
            <p className="muted"><strong style={{ color: "var(--text)" }}>Custody state.</strong> Current status, masked custodian, unresolved handovers and suspicious-activity flags are shown.</p>
            <p className="muted"><strong style={{ color: "var(--text)" }}>Honest limits.</strong> A valid hash chain proves the digital record is unaltered. It does not by itself prove the physical item in hand is authentic — pair it with seals, serial numbers and evidence photos.</p>
          </div>
        </section>
      </div>
    </Shell>
  );
}
