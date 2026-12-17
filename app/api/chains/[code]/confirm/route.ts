import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-server";
import { confirmHandover } from "@/lib/custody";
import { badRequest, jsonError, readJson, unauthorized } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * Dashboard-assisted confirmation. The receiver's phone number must still
 * match the intended receiver exactly; the WhatsApp CONFIRM command remains
 * the primary path.
 */
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    if (!(await requireAdmin(request))) return unauthorized();
    const { code } = await params;
    const body = await readJson<{ confirmerPhone?: string }>(request);
    if (!body.confirmerPhone) return badRequest("Receiver phone number is required to confirm.");
    const result = await confirmHandover({ code, confirmerPhone: body.confirmerPhone, source: "dashboard" });
    return NextResponse.json({ chain: result.chain, pendingHandover: result.pending });
  } catch (error) {
    return jsonError(error, 400);
  }
}
