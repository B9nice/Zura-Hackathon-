import { createHmac, timingSafeEqual } from "node:crypto";
import { env, getSetupStatus } from "./env";
import { normalizePhone } from "./phone";

/**
 * Validate Twilio's X-Twilio-Signature: HMAC-SHA1 (base64) of the full URL
 * followed by each POST parameter key+value in alphabetical key order.
 * https://www.twilio.com/docs/usage/security#validating-requests
 */
export function validateTwilioSignature(
  url: string,
  params: Record<string, string>,
  signature: string | null,
  authToken: string = env.twilioAuthToken,
): boolean {
  if (!signature || !authToken) return false;
  const data =
    url +
    Object.keys(params)
      .sort()
      .map((key) => `${key}${params[key]}`)
      .join("");
  const expected = createHmac("sha1", authToken).update(data).digest("base64");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function twiml(message: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(message)}</Message></Response>`;
}

export interface TwilioMessage {
  sid: string;
  from: string;
  to: string;
  body: string;
  direction: string;
  dateCreated: string | null;
  status: string | null;
}

export function whatsAppAddress(phone: string): string {
  return phone.startsWith("whatsapp:") ? phone : `whatsapp:${phone}`;
}

/**
 * List recent messages sent TO our WhatsApp sender via the Twilio REST API.
 * This powers the no-webhook polling fallback for accounts that cannot
 * configure sandbox webhook settings.
 */
export async function listInboundWhatsAppMessages(pageSize = 50): Promise<TwilioMessage[]> {
  if (!getSetupStatus().twilioConfigured) {
    throw new Error(
      "Twilio is not configured (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM).",
    );
  }
  const to = whatsAppAddress(env.twilioWhatsAppFrom);
  const url = new URL(
    `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(env.twilioAccountSid)}/Messages.json`,
  );
  url.searchParams.set("To", to);
  url.searchParams.set("PageSize", String(Math.min(Math.max(pageSize, 1), 100)));

  const response = await fetch(url, {
    headers: {
      Authorization: `Basic ${Buffer.from(`${env.twilioAccountSid}:${env.twilioAuthToken}`).toString("base64")}`,
    },
    cache: "no-store",
  });
  const payload = (await response.json().catch(() => ({}))) as {
    messages?: Array<Record<string, string | null>>;
    message?: string;
  };
  if (!response.ok) {
    throw new Error(payload.message || `Twilio message list failed with HTTP ${response.status}.`);
  }
  return (payload.messages ?? []).map((message) => ({
    sid: String(message.sid ?? ""),
    from: String(message.from ?? ""),
    to: String(message.to ?? ""),
    body: String(message.body ?? ""),
    direction: String(message.direction ?? ""),
    dateCreated: message.date_created ?? null,
    status: message.status ?? null,
  }));
}

export interface SendResult {
  sent: boolean;
  reason?: string;
  sid?: string;
}

/**
 * Send an outbound WhatsApp message via the Twilio REST API.
 * Gracefully reports (never fakes) when Twilio is not configured.
 */
export async function sendWhatsApp(toPhone: string, body: string): Promise<SendResult> {
  if (!getSetupStatus().twilioConfigured) {
    return { sent: false, reason: "Twilio is not configured (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM)." };
  }
  const to = normalizePhone(toPhone);
  if (!to) return { sent: false, reason: "Invalid recipient phone number." };
  const from = env.twilioWhatsAppFrom.startsWith("whatsapp:")
    ? env.twilioWhatsAppFrom
    : `whatsapp:${env.twilioWhatsAppFrom}`;

  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(env.twilioAccountSid)}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${env.twilioAccountSid}:${env.twilioAuthToken}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ From: from, To: `whatsapp:${to}`, Body: body }),
    },
  );

  const payload = (await response.json().catch(() => ({}))) as { sid?: string; message?: string };
  if (!response.ok) {
    const reason = payload.message || `Twilio returned HTTP ${response.status}.`;
    // Twilio trial WhatsApp senders only allow pre-approved template messages
    // (error: "ContentSid Required"). If a template is configured, retry with
    // it, passing the full reply as variable {{1}}.
    if (/contentsid/i.test(reason) && env.twilioContentSid) {
      const retry = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(env.twilioAccountSid)}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${Buffer.from(`${env.twilioAccountSid}:${env.twilioAuthToken}`).toString("base64")}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({
            From: from,
            To: `whatsapp:${to}`,
            ContentSid: env.twilioContentSid,
            ContentVariables: JSON.stringify({ "1": body.replace(/\s+/g, " ").slice(0, 300), "2": (body.match(/[A-Z]{2}-\d{4}-[A-Z]{2}/)?.[0] ?? "CHAINTRACE") }),
          }),
        },
      );
      const retryPayload = (await retry.json().catch(() => ({}))) as { sid?: string; message?: string };
      if (!retry.ok) {
        return { sent: false, reason: retryPayload.message || `Twilio template send returned HTTP ${retry.status}.` };
      }
      return { sent: true, sid: retryPayload.sid };
    }
    return { sent: false, reason };
  }
  return { sent: true, sid: payload.sid };
}
