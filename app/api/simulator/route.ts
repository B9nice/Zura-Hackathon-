import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-server";
import { processCommand } from "@/lib/custody";
import { badRequest, jsonError, readJson, unauthorized } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * Authenticated WhatsApp command simulator. Exercises exactly the same
 * command logic as the Twilio webhook, but messages are simulated in the
 * dashboard — nothing is sent through Twilio from here.
 */
export async function POST(request: Request) {
  try {
    if (!(await requireAdmin(request))) return unauthorized();
    const body = await readJson<{ fromPhone?: string; message?: string }>(request);
    if (!body.fromPhone || !body.message?.trim()) {
      return badRequest("Simulated sender phone and a command message are required.");
    }
    const result = await processCommand({
      fromPhone: body.fromPhone,
      body: body.message,
      source: "simulator",
    });
    return NextResponse.json({
      reply: result.reply,
      chainCode: result.chainCode ?? null,
      simulatedNotification: result.notification ?? null,
    });
  } catch (error) {
    return jsonError(error, 400);
  }
}
