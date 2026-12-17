import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-server";
import { completeChain } from "@/lib/custody";
import { badRequest, jsonError, readJson, unauthorized } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    if (!(await requireAdmin(request))) return unauthorized();
    const { code } = await params;
    const body = await readJson<{ actorPhone?: string }>(request);
    if (!body.actorPhone) return badRequest("Current custodian phone is required.");
    const chain = await completeChain({ code, actorPhone: body.actorPhone, source: "dashboard" });
    return NextResponse.json({ chain });
  } catch (error) {
    return jsonError(error, 400);
  }
}
