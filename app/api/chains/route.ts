import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-server";
import { createChain } from "@/lib/custody";
import { badRequest, jsonError, readJson, unauthorized } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    if (!(await requireAdmin(request))) return unauthorized();
    const url = new URL(request.url);
    const search = (url.searchParams.get("search") ?? "").trim();
    const status = (url.searchParams.get("status") ?? "").trim();
    const flagged = url.searchParams.get("flagged") === "true";

    let query = getSupabaseAdmin()
      .from("chains")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (status) query = query.eq("status", status);
    if (flagged) query = query.eq("is_flagged", true);
    if (search) {
      const term = search.replace(/[%_]/g, "");
      query = query.or(
        `chain_code.ilike.%${term}%,item_description.ilike.%${term}%,origin_location.ilike.%${term}%,destination_location.ilike.%${term}%,current_custodian_phone.ilike.%${term}%`,
      );
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return NextResponse.json({ chains: data ?? [] });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin(request);
    if (!admin) return unauthorized();
    const body = await readJson<{ item?: string; origin?: string; destination?: string; senderPhone?: string; receiverName?: string; receiverPhone?: string; transporterName?: string; transporterPhone?: string; vehicleDetails?: string; maxScans?: number | null }>(request);
    if (!body.item || !body.origin || !body.destination || !body.senderPhone) {
      return badRequest("Item, origin, destination and sender phone are required.");
    }
    const chain = await createChain({
      item: body.item,
      origin: body.origin,
      destination: body.destination,
      senderPhone: body.senderPhone,
      receiverName: body.receiverName,
      receiverPhone: body.receiverPhone,
      transporterName: body.transporterName,
      transporterPhone: body.transporterPhone,
      vehicleDetails: body.vehicleDetails,
      maxScans: body.maxScans === undefined ? 1 : body.maxScans,
      source: "dashboard",
    });
    return NextResponse.json({ chain }, { status: 201 });
  } catch (error) {
    return jsonError(error, 400);
  }
}
