"use client";

import { useRef, useState, type FormEvent } from "react";
import Shell from "@/components/Shell";
import { ErrorNotice, PageHeader } from "@/components/ui";
import { apiJson } from "@/lib/supabase-browser";

interface Message {
  direction: "out" | "in";
  from: string;
  text: string;
}

const QUICK = [
  "NEW CHAIN: Laptop FROM Lagos TO Abuja",
  "STATUS: ZR-4829-XK",
  "HANDOVER: ZR-4829-XK TO +2348012345678",
  "CONFIRM: ZR-4829-XK",
  "VERIFY: ZR-4829-XK",
  "LOG: ZR-4829-XK",
  "6.5244,3.3792",
  "HELP",
];

export default function SimulatorPage() {
  const [fromPhone, setFromPhone] = useState("+2349021656019");
  const [message, setMessage] = useState("NEW CHAIN: Laptop FROM Lagos TO Abuja");
  const [messages, setMessages] = useState<Message[]>([
    {
      direction: "in",
      from: "CHAINTRACE simulator",
      text: "This simulator runs the exact command logic used by the Twilio WhatsApp webhook, against your real Supabase database. Messages here are simulated — nothing is sent through Twilio. Change the sender number to act as the sender, agent or receiver.",
    },
  ]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [lastCode, setLastCode] = useState("");
  const windowRef = useRef<HTMLDivElement>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!message.trim()) return;
    const outgoing = message.trim();
    setMessages((current) => [...current, { direction: "out", from: fromPhone, text: outgoing }]);
    setMessage("");
    setBusy(true);
    setError("");
    try {
      const result = await apiJson<{
        reply: string;
        chainCode: string | null;
        simulatedNotification: { to: string; body: string } | null;
      }>("/api/simulator", {
        method: "POST",
        body: JSON.stringify({ fromPhone, message: outgoing }),
      });
      if (result.chainCode) setLastCode(result.chainCode);
      setMessages((current) => [
        ...current,
        { direction: "in", from: "CHAINTRACE", text: result.reply },
        ...(result.simulatedNotification
          ? [
              {
                direction: "in" as const,
                from: `Would notify ${result.simulatedNotification.to} on WhatsApp (simulated)`,
                text: result.simulatedNotification.body,
              },
            ]
          : []),
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulator request failed.");
    } finally {
      setBusy(false);
      requestAnimationFrame(() => {
        windowRef.current?.scrollTo({ top: windowRef.current.scrollHeight, behavior: "smooth" });
      });
    }
  }

  function useQuick(command: string) {
    setMessage(lastCode ? command.replaceAll("ZR-4829-XK", lastCode) : command);
  }

  return (
    <Shell>
      <PageHeader
        eyebrow="Rehearsal tool"
        title="WhatsApp command simulator"
        description="Clearly a simulator, not live Twilio: it exercises the same parser, custody rules, hash chain and database writes as the real webhook, so the demo flow can be rehearsed end to end."
      />

      {error && <ErrorNotice message={error} />}

      <div className="detail-grid">
        <section className="stack" style={{ gap: 16 }}>
          <div className="chat-window" ref={windowRef} aria-live="polite">
            {messages.map((item, index) => (
              <div className={`bubble ${item.direction}`} key={index}>
                <span className="bubble-meta">{item.from}</span>
                {item.text}
              </div>
            ))}
            {busy && <div className="bubble in"><span className="bubble-meta">CHAINTRACE</span>Processing…</div>}
          </div>

          <form onSubmit={onSubmit} className="stack" style={{ gap: 12 }}>
            <div className="field">
              <label htmlFor="fromPhone">Simulated sender number</label>
              <input id="fromPhone" value={fromPhone} onChange={(e) => setFromPhone(e.target.value)} inputMode="tel" />
              <span className="hint">
                Act as each party by changing this number: sender → delivery agent → receiving
                organisation. Try a wrong number to see suspicious-activity flagging.
              </span>
            </div>
            <div className="field">
              <label htmlFor="message">WhatsApp command</label>
              <input id="message" value={message} onChange={(e) => setMessage(e.target.value)} autoComplete="off" />
            </div>
            <div>
              <button className="btn btn-primary" type="submit" disabled={busy}>
                {busy ? "Sending…" : "Send simulated message"}
              </button>
            </div>
          </form>
        </section>

        <aside className="stack">
          <section className="card">
            <h2>Quick commands</h2>
            <p className="muted small" style={{ margin: "8px 0 16px" }}>
              {lastCode
                ? `Using your latest chain code ${lastCode} in place of the example.`
                : "Create a chain first and the example code will be replaced automatically."}
            </p>
            <div className="quick-commands">
              {QUICK.map((command) => (
                <button key={command} type="button" onClick={() => useQuick(command)}>
                  {lastCode ? command.replaceAll("ZR-4829-XK", lastCode) : command}
                </button>
              ))}
            </div>
          </section>

          <section className="card">
            <h2>Demo script</h2>
            <ol className="muted" style={{ margin: "12px 0 0", paddingLeft: 20, display: "grid", gap: 10 }}>
              <li>As <span className="mono">+2349021656019</span>, create the Lagos → Abuja laptop chain.</li>
              <li>Hand over to the delivery agent&apos;s number.</li>
              <li>Switch the sender to the agent and send CONFIRM.</li>
              <li>As the agent, hand over to the Abuja receiver with FINAL added.</li>
              <li>Switch to the receiver and CONFIRM — chain completes.</li>
              <li>Scan the QR code, then try confirming again to trigger a duplicate-confirmation flag.</li>
            </ol>
          </section>
        </aside>
      </div>
    </Shell>
  );
}
