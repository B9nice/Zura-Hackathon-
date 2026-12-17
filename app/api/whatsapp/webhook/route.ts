import { processCommand } from "@/lib/custody";
import { env, getSetupStatus } from "@/lib/env";
import { sendWhatsApp, twiml, validateTwilioSignature } from "@/lib/twilio";

export const dynamic = "force-dynamic";

/**
 * Twilio WhatsApp webhook.
 * Configure in Twilio Console > Messaging > Try it out > WhatsApp Sandbox
 * (or your production sender): "When a message comes in" ->
 * https://<your-domain>/api/whatsapp/webhook  (HTTP POST)
 */
export async function POST(request: Request) {
  if (!env.twilioAuthToken || /replace_me/i.test(env.twilioAuthToken)) {
    return new Response(
      "CHAINTRACE webhook is not configured: TWILIO_AUTH_TOKEN is missing on the server.",
      { status: 503 },
    );
  }

  const form = await request.formData().catch(() => null);
  if (!form) return new Response("Expected form-encoded Twilio webhook payload.", { status: 400 });

  const params: Record<string, string> = {};
  form.forEach((value, key) => {
    params[key] = String(value);
  });

  // Twilio signs the exact public URL it called. Prefer the configured app
  // URL so proxies/Vercel rewrites cannot break signature validation.
  const webhookUrl = env.appUrl
    ? `${env.appUrl}/api/whatsapp/webhook`
    : request.url;
  const signature = request.headers.get("x-twilio-signature");
  if (!validateTwilioSignature(webhookUrl, params, signature)) {
    return new Response("Invalid Twilio signature.", { status: 403 });
  }

  const from = params.From ?? "";
  const body = params.Body ?? "";

  try {
    const latitude = params.Latitude ? Number(params.Latitude) : null;
    const longitude = params.Longitude ? Number(params.Longitude) : null;
    const result = await processCommand({
      fromPhone: from,
      body,
      source: "whatsapp",
      mediaUrl: params.MediaUrl0 || null,
      latitude: Number.isFinite(latitude) ? latitude : null,
      longitude: Number.isFinite(longitude) ? longitude : null,
    });

    // Notify the receiver of a new pending handover (best effort; the
    // sender's reply is returned regardless via TwiML).
    if (result.notification && getSetupStatus().twilioConfigured) {
      const sent = await sendWhatsApp(result.notification.to, result.notification.body);
      if (!sent.sent) console.error("Receiver notification failed:", sent.reason);
    }

    return new Response(twiml(result.reply), {
      headers: { "Content-Type": "text/xml; charset=utf-8" },
    });
  } catch (error) {
    console.error("WhatsApp webhook failed", error);
    return new Response(
      twiml("CHAINTRACE: The service is not fully set up yet or hit an error. Please try again shortly."),
      { headers: { "Content-Type": "text/xml; charset=utf-8" } },
    );
  }
}

export async function GET() {
  return Response.json({
    service: "CHAINTRACE WhatsApp webhook",
    method: "POST form-encoded Twilio payloads to this URL.",
    twilioConfigured: getSetupStatus().twilioConfigured,
  });
}
