import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-server";
import { env, getSetupStatus } from "@/lib/env";
import { jsonError, unauthorized } from "@/lib/http";
import { pollWhatsAppInbox } from "@/lib/polling";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function hasValidCronSecret(request: Request): boolean {
  if (!env.cronSecret || /replace_me/i.test(env.cronSecret)) return false;
  const header = request.headers.get("authorization") ?? "";
  const token = header.replace(/^Bearer\s+/i, "").trim();
  if (!token) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(env.cronSecret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * No-webhook polling fallback.
 *
 * Authorised by EITHER a signed-in admin session (dashboard "Sync WhatsApp
 * inbox" button) OR `Authorization: Bearer <CRON_SECRET>` (external cron,
 * e.g. cron-job.org, GitHub Actions, or Vercel Cron with a wrapper that
 * adds the header). Lists recent inbound Twilio messages to our sender,
 * processes CHAINTRACE commands once each (MessageSid dedupe), and replies
 * via the Twilio Messages API.
 */
export async function POST(request: Request) {
  try {
    const authorised = hasValidCronSecret(request) || (await requireAdmin(request)) !== null;
    if (!authorised) {
      return unauthorized("Sign in as an admin, or send Authorization: Bearer <CRON_SECRET>.");
    }

    const status = getSetupStatus();
    if (!status.supabaseConfigured || !status.twilioConfigured) {
      return NextResponse.json(
        {
          error:
            "Polling needs Supabase and Twilio configured first. Check Settings & Setup for the missing environment variables.",
          code: "setup_required",
        },
        { status: 503 },
      );
    }

    const summary = await pollWhatsAppInbox(50);
    return NextResponse.json({ ok: true, ...summary });
  } catch (error) {
    return jsonError(error);
  }
}
