import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-server";
import { jsonError, unauthorized } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    if (!(await requireAdmin(request))) return unauthorized();
    const supabase = getSupabaseAdmin();
    const count = async (build: (query: ReturnType<typeof supabase.from>) => unknown) => {
      const { count: value, error } = (await build(supabase.from("chains"))) as {
        count: number | null;
        error: { message: string } | null;
      };
      if (error) throw new Error(error.message);
      return value ?? 0;
    };

    const [total, active, completed, flagged, pendingResult, recentChains, recentAudit] = await Promise.all([
      count((q) => q.select("id", { count: "exact", head: true })),
      count((q) => q.select("id", { count: "exact", head: true }).eq("status", "active")),
      count((q) => q.select("id", { count: "exact", head: true }).eq("status", "completed")),
      count((q) => q.select("id", { count: "exact", head: true }).eq("is_flagged", true)),
      supabase.from("pending_handovers").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("chains").select("*").order("created_at", { ascending: false }).limit(6),
      supabase
        .from("audit_logs")
        .select("*, chains(chain_code)")
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

    if (pendingResult.error) throw new Error(pendingResult.error.message);
    if (recentChains.error) throw new Error(recentChains.error.message);
    if (recentAudit.error) throw new Error(recentAudit.error.message);

    return NextResponse.json({
      stats: { total, active, completed, flagged, pendingHandovers: pendingResult.count ?? 0 },
      recentChains: recentChains.data ?? [],
      recentActivity: recentAudit.data ?? [],
    });
  } catch (error) {
    return jsonError(error);
  }
}
