import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { requireAdmin } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

function hasValidCronSecret(request: Request): boolean {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!env.cronSecret || !token) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(env.cronSecret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Admin/cron-only diagnostic: list Twilio Content templates available to the
 * configured account (trial accounts must send WhatsApp via a pre-approved
 * template ContentSid). Returns template metadata only, never credentials.
 */
export async function GET(request: Request) {
  const authorised = hasValidCronSecret(request) || (await requireAdmin(request)) !== null;
  if (!authorised) {
    return NextResponse.json({ error: "Sign in as an admin, or send Authorization: Bearer <CRON_SECRET>." }, { status: 401 });
  }
  if (!env.twilioAccountSid || !env.twilioAuthToken) {
    return NextResponse.json({ error: "Twilio is not configured." }, { status: 503 });
  }
  const response = await fetch("https://content.twilio.com/v1/Content?PageSize=50", {
    headers: {
      Authorization: `Basic ${Buffer.from(`${env.twilioAccountSid}:${env.twilioAuthToken}`).toString("base64")}`,
    },
    cache: "no-store",
  });
  const payload = (await response.json().catch(() => ({}))) as {
    contents?: Array<Record<string, unknown>>;
    message?: string;
  };
  if (!response.ok) {
    return NextResponse.json(
      { error: payload.message || `Twilio Content API returned HTTP ${response.status}.` },
      { status: 502 },
    );
  }
  const templates = (payload.contents ?? []).map((item) => ({
    sid: item.sid,
    friendlyName: item.friendly_name,
    language: item.language,
    variables: item.variables,
    types: item.types,
    approvalRequests: item.approval_requests,
  }));
  return NextResponse.json({ ok: true, count: templates.length, templates });
}
