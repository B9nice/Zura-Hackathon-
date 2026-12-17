import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-server";
import { expireStalePending, getChainByCode, getEvents, getPendingHandover } from "@/lib/custody";
import { verifyHashChain } from "@/lib/hash";
import { jsonError, unauthorized } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import type { EvidenceFile } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    if (!(await requireAdmin(request))) return unauthorized();
    const { code } = await params;
    let chain = await getChainByCode(code);
    if (!chain) return NextResponse.json({ error: `No chain found with code ${code.toUpperCase()}.` }, { status: 404 });
    chain = await expireStalePending(chain, "dashboard");

    const events = await getEvents(chain.id);
    const pendingHandover = await getPendingHandover(chain.id);
    const integrity = verifyHashChain(events.map((event) => ({ ...event, chain_code: chain!.chain_code })));

    const { data: evidenceData, error: evidenceError } = await getSupabaseAdmin()
      .from("evidence_files")
      .select("*")
      .eq("chain_id", chain.id)
      .order("created_at", { ascending: false });
    if (evidenceError) throw new Error(evidenceError.message);

    const evidence: EvidenceFile[] = [];
    for (const file of (evidenceData ?? []) as EvidenceFile[]) {
      // Evidence lives in the public handoff-photos bucket (base schema).
      const { data: publicUrlData } = getSupabaseAdmin()
        .storage.from("handoff-photos")
        .getPublicUrl(file.storage_path);
      evidence.push({ ...file, signed_url: file.public_url ?? publicUrlData?.publicUrl ?? null });
    }

    const { data: handovers, error: handoverError } = await getSupabaseAdmin()
      .from("pending_handovers")
      .select("*")
      .eq("chain_id", chain.id)
      .order("created_at", { ascending: false });
    if (handoverError) throw new Error(handoverError.message);

    return NextResponse.json({ chain, events, pendingHandover, handovers: handovers ?? [], evidence, integrity });
  } catch (error) {
    return jsonError(error);
  }
}
