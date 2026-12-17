import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-server";
import { initiateHandover } from "@/lib/custody";
import { badRequest, jsonError, readJson, unauthorized } from "@/lib/http";
import { sendWhatsApp } from "@/lib/twilio";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    if (!(await requireAdmin(request))) return unauthorized();
    const { code } = await params;
    const body = await readJson<{ fromPhone?: string; toPhone?: string; isFinal?: boolean; note?: string; notify?: boolean }>(request);
    if (!body.fromPhone || !body.toPhone) return badRequest("Current custodian phone and receiver phone are required.");

    const result = await initiateHandover({
      code,
      fromPhone: body.fromPhone,
      toPhone: body.toPhone,
      isFinal: body.isFinal,
      note: body.note,
      source: "dashboard",
    });

    const notification = body.notify === false
      ? { sent: false, reason: "Notification skipped by request." }
      : await sendWhatsApp(result.notification.to, result.notification.body);

    return NextResponse.json({ chain: result.chain, pendingHandover: result.pending, notification }, { status: 201 });
  } catch (error) {
    return jsonError(error, 400);
  }
}
