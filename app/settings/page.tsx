"use client";

import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import WhatsAppSync from "@/components/WhatsAppSync";
import { ErrorNotice, Loading, PageHeader } from "@/components/ui";

interface SetupStatus {
  supabaseUrl: boolean;
  supabasePublishableKey: boolean;
  supabaseSecretKey: boolean;
  supabaseConfigured: boolean;
  twilioAccountSid: boolean;
  twilioAuthToken: boolean;
  twilioWhatsAppFrom: boolean;
  twilioConfigured: boolean;
  adminEmails: boolean;
  appUrl: boolean;
  cronSecret: boolean;
  databaseReady: boolean;
  databaseMessage: string;
}

function CheckItem({ done, title, children }: { done: boolean; title: string; children: React.ReactNode }) {
  return (
    <li>
      <span className={`check-dot ${done ? "done" : "missing"}`} aria-hidden="true">{done ? "✓" : "!"}</span>
      <div>
        <strong>{title}</strong>
        <div className="muted small" style={{ marginTop: 3 }}>{children}</div>
      </div>
    </li>
  );
}

export default function SettingsPage() {
  const [status, setStatus] = useState<SetupStatus | null>(null);
  const [error, setError] = useState("");
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
    fetch("/api/setup/status")
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not read setup status.");
        setStatus((await response.json()) as SetupStatus);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not read setup status."));
  }, []);

  const webhookUrl = `${origin || "https://your-domain.vercel.app"}/api/whatsapp/webhook`;

  return (
    <Shell>
      <PageHeader
        eyebrow="Configuration"
        title="Settings & setup"
        description="Live configuration state, read from the server without exposing any secret values. Work through the checklist until every item is green."
      />

      {error && <ErrorNotice message={error} />}
      {!status && !error && <Loading label="Checking configuration…" />}

      {status && (
        <div className="detail-grid">
          <section className="card">
            <h2>Setup checklist</h2>
            <ul className="checklist" style={{ marginTop: 10 }}>
              <CheckItem done={status.supabaseUrl} title="Supabase project URL">
                <span className="env-name">NEXT_PUBLIC_SUPABASE_URL</span>
              </CheckItem>
              <CheckItem done={status.supabasePublishableKey} title="Supabase publishable key">
                <span className="env-name">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</span> (or legacy anon key)
              </CheckItem>
              <CheckItem done={status.supabaseSecretKey} title="Supabase secret key (server-only)">
                <span className="env-name">SUPABASE_SECRET_KEY</span> — never prefix with NEXT_PUBLIC_.
              </CheckItem>
              <CheckItem done={status.databaseReady} title="Database schema installed">
                {status.databaseMessage} Base schema already run — run only <code>supabase/migration_chaintrace.sql</code> in the Supabase SQL Editor.
              </CheckItem>
              <CheckItem done={status.adminEmails} title="Admin allowlist">
                <span className="env-name">ADMIN_EMAILS</span> — comma-separated dashboard admin emails.
              </CheckItem>
              <CheckItem done={status.twilioAccountSid && status.twilioAuthToken} title="Twilio credentials (server-only)">
                <span className="env-name">TWILIO_ACCOUNT_SID</span> and <span className="env-name">TWILIO_AUTH_TOKEN</span>
              </CheckItem>
              <CheckItem done={status.twilioWhatsAppFrom} title="Twilio WhatsApp sender">
                <span className="env-name">TWILIO_WHATSAPP_FROM</span> — sandbox sender in{" "}
                <code>whatsapp:+&lt;number&gt;</code> format (see README for the current sender).
              </CheckItem>
              <CheckItem done={status.appUrl} title="Public app URL">
                <span className="env-name">NEXT_PUBLIC_APP_URL</span> — used for QR links and Twilio
                signature validation. Must match the deployed domain exactly.
              </CheckItem>
              <CheckItem done={status.cronSecret} title="Cron secret for WhatsApp polling (recommended)">
                <span className="env-name">CRON_SECRET</span> — lets an external cron sync the
                WhatsApp inbox hands-free when webhook settings are inaccessible.
              </CheckItem>
            </ul>
          </section>

          <div className="stack">
            <WhatsAppSync />

            <section className="card">
              <h2>Twilio webhook (optional)</h2>
              <p className="muted small" style={{ margin: "8px 0 14px" }}>
                If your Twilio account can access sandbox settings, set “When a message comes
                in” to this URL with HTTP POST for instant replies — the webhook is preferred
                when available. If settings are behind an upgrade wall, the polling sync above
                (plus an external cron with <span className="env-name">CRON_SECRET</span>) covers
                the same flow without it. Test phones join the sandbox first by sending the join
                phrase (for example <code>join twilio-trial</code>) to the sandbox sender number.
              </p>
              <pre className="code-block">{webhookUrl}</pre>
              <p className="muted small" style={{ marginTop: 12 }}>
                Webhook requests are verified with Twilio&apos;s HMAC-SHA1 signature before any
                command runs. Polling dedupes by MessageSid, so running both is safe.
              </p>
            </section>

            <section className="card">
              <h2>Security notes</h2>
              <div className="stack muted small" style={{ gap: 10, marginTop: 12 }}>
                <p>• Secret keys live only in Vercel environment variables and server code — never in the browser or this repository.</p>
                <p>• Custody events and audit logs are append-only, enforced by database triggers as well as application logic.</p>
                <p>• Row Level Security denies direct browser access to chain data; the server enforces the admin allowlist on every API route.</p>
                <p>• Hash verification proves digital record integrity, not physical item authenticity. Pair CHAINTRACE with seals, serial numbers and evidence photos.</p>
              </div>
            </section>

            <section className="card">
              <h2>Integration honesty</h2>
              <p className="muted small" style={{ marginTop: 10 }}>
                {status.twilioConfigured
                  ? "Twilio environment variables are present. Send a real WhatsApp command to the sandbox number to prove the live path end to end."
                  : "Twilio is not fully configured on this deployment yet, so live WhatsApp delivery is not active. The simulator rehearses the same logic without sending real messages."}
              </p>
            </section>
          </div>
        </div>
      )}
    </Shell>
  );
}
