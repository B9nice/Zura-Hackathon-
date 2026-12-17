import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-server";
import { jsonError, unauthorized } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    if (!(await requireAdmin(request))) return unauthorized();
    const url = new URL(request.url);
    const action = (url.searchParams.get("action") ?? "").trim();
    const search = (url.searchParams.get("search") ?? "").trim().replace(/[%_]/g, "");

    let query = getSupabaseAdmin()
      .from("audit_logs")
      .select("*, chains(chain_code)")
      .order("created_at", { ascending: false })
      .limit(300);
    if (action) query = query.eq("action", action);
    if (search) query = query.or(`actor.ilike.%${search}%,action.ilike.%${search}%`);

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return NextResponse.json({ logs: data ?? [] });
  } catch (error) {
    return jsonError(error);
  }
}
