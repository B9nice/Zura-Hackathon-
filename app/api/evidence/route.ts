import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-server";
import { appendEvent, audit, getChainByCode } from "@/lib/custody";
import { badRequest, jsonError, unauthorized } from "@/lib/http";
import { normalizePhone } from "@/lib/phone";
import { getSupabaseAdmin } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "application/pdf",
]);

/**
 * Evidence upload to the base-schema public bucket `handoff-photos`.
 * Always records evidence_files + a hash-linked custody event. When
 * latitude/longitude and a handler phone are also supplied, it additionally
 * writes a legacy `handoffs` row (whose photo/location columns are NOT
 * NULL in the base schema). custody_events remains the primary record.
 *
 * WARNING: `handoff-photos` is a PUBLIC bucket and `public_handoffs`
 * exposes exact coordinates + photo URLs. See README.
 */
export async function POST(request: Request) {
  try {
    const admin = await requireAdmin(request);
    if (!admin) return unauthorized();

    const form = await request.formData();
    const code = String(form.get("code") ?? "");
    const uploadedBy = String(form.get("uploadedBy") ?? "").trim() || admin.email;
    const latRaw = String(form.get("latitude") ?? "").trim();
    const lngRaw = String(form.get("longitude") ?? "").trim();
    const file = form.get("file");
    if (!code || !(file instanceof File)) return badRequest("Chain code and a file are required.");
    if (file.size === 0) return badRequest("The uploaded file is empty.");
    if (file.size > MAX_BYTES) return badRequest("Evidence files must be 10 MB or smaller.");
    if (file.type && !ALLOWED_TYPES.has(file.type)) {
      return badRequest("Only JPG, PNG, WebP, HEIC images or PDF documents are accepted as evidence.");
    }

    let latitude: number | null = null;
    let longitude: number | null = null;
    if (latRaw || lngRaw) {
      latitude = Number(latRaw);
      longitude = Number(lngRaw);
      if (
        !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180
      ) {
        return badRequest("Latitude must be between -90 and 90 and longitude between -180 and 180.");
      }
    }
    const handlerPhone = normalizePhone(uploadedBy);
    const wantsLegacyHandoff = latitude !== null && longitude !== null;
    if (wantsLegacyHandoff && !handlerPhone) {
      return badRequest("A handler phone number is required to record a legacy handoff with location.");
    }

    const chain = await getChainByCode(code);
    if (!chain) return NextResponse.json({ error: `No chain found with code ${code.toUpperCase()}.` }, { status: 404 });

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120) || "evidence";
    const storagePath = `${chain.chain_code}/${Date.now()}-${safeName}`;
    const supabase = getSupabaseAdmin();

    const { error: uploadError } = await supabase.storage
      .from("handoff-photos")
      .upload(storagePath, file, { contentType: file.type || "application/octet-stream", upsert: false });
    if (uploadError) {
      throw new Error(
        /bucket.*not found/i.test(uploadError.message)
          ? "Storage bucket `handoff-photos` is missing. Run supabase/schema.sql (base schema) first."
          : uploadError.message,
      );
    }

    const { data: publicUrlData } = supabase.storage.from("handoff-photos").getPublicUrl(storagePath);
    const publicUrl = publicUrlData?.publicUrl ?? null;

    const { data: record, error: insertError } = await supabase
      .from("evidence_files")
      .insert({
        chain_id: chain.id,
        chain_code: chain.chain_code,
        file_name: file.name,
        storage_path: storagePath,
        public_url: publicUrl,
        mime_type: file.type || null,
        size_bytes: file.size,
        uploaded_by: uploadedBy,
        location_lat: latitude,
        location_lng: longitude,
      })
      .select("*")
      .single();
    if (insertError) throw new Error(insertError.message);

    let legacyHandoff = false;
    if (wantsLegacyHandoff && publicUrl && handlerPhone) {
      const { error: handoffError } = await supabase.from("handoffs").insert({
        chain_code: chain.chain_code,
        handler_phone: handlerPhone,
        location_lat: latitude,
        location_lng: longitude,
        photo_url: publicUrl,
      });
      if (handoffError) throw new Error(handoffError.message);
      legacyHandoff = true;
    }

    await appendEvent(chain, {
      eventType: "evidence_attached",
      actorPhone: handlerPhone,
      metadata: {
        evidence_file_id: record.id,
        file_name: file.name,
        storage_path: storagePath,
        public_url: publicUrl,
        location_lat: latitude,
        location_lng: longitude,
        legacy_handoff: legacyHandoff,
      },
    });
    await audit("evidence_attached", "dashboard", admin.email, chain.id, {
      code: chain.chain_code,
      file_name: file.name,
      legacy_handoff: legacyHandoff,
    });

    return NextResponse.json({ evidence: record, legacyHandoff }, { status: 201 });
  } catch (error) {
    return jsonError(error, 400);
  }
}
