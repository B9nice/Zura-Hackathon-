import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-server";
import { expireStalePending, getChainByCode } from "@/lib/custody";
import { jsonError, unauthorized } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import type { PendingHandover } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    if (!(await requireAdmin(request))) return unauthorized();
    const url = new URL(request.url);
    const status = (url.searchParams.get("status") ?? "pending").trim();

    let query = getSupabaseAdmin()
      .from("pending_handovers")
      .select("*, chains(chain_code, item_description, origin_location, destination_location, status)")
      .order("created_at", { ascending: false })
      .limit(200);
    if (status !== "all") query = query.eq("status", status);

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    let handovers = (data ?? []) as PendingHandover[];

    // Surface expired pending handovers accurately and flag their chains.
    if (status === "pending" || status === "all") {
      const staleCodes = new Set(
        handovers
          .filter((h) => h.status === "pending" && new Date(h.expires_at).getTime() <= Date.now())
          .map((h) => h.chains?.chain_code)
          .filter(Boolean) as string[],
      );
      for (const code of staleCodes) {
        const chain = await getChainByCode(code);
        if (chain) await expireStalePending(chain, "dashboard");
      }
      if (staleCodes.size > 0) {
        const refreshed = await query;
        if (!refreshed.error) handovers = (refreshed.data ?? []) as PendingHandover[];
      }
    }

    return NextResponse.json({ handovers });
  } catch (error) {
    return jsonError(error);
  }
}
