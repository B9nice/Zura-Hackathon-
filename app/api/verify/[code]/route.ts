import { NextResponse } from "next/server";
import { verifyChain } from "@/lib/custody";
import { jsonError } from "@/lib/http";
import { maskPhone } from "@/lib/phone";
import { getSupabaseAdmin } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

/**
 * Public verification. Prefers the base schema's masked views
 * (public_chains / public_handoffs) for chain and legacy handoff fields,
 * and exposes only limited data: no full phone numbers, no audit details.
 *
 * Note: public_handoffs intentionally (per the base schema) exposes exact
 * location coordinates and photo URLs, and handoff-photos is a public
 * bucket. That exposure is surfaced here and warned about in the README.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await params;
    const report = await verifyChain(code, "public", null);
    if (!report.exists || !report.chain) {
      return NextResponse.json(
        { exists: false, code: code.toUpperCase(), warnings: report.warnings },
        { status: 404 },
      );
    }
    const chain = report.chain;

    const supabase = getSupabaseAdmin();
    // One-time QR scan detection: every verification is audited, so the
    // count of verification attempts is the scan number for this QR label.
    const { count: scanCount } = await supabase
      .from("audit_logs")
      .select("id", { count: "exact", head: true })
      .eq("chain_id", chain.id)
      .eq("action", "verification_attempt");
    const scanNumber = scanCount ?? 1;
    const createdEvent = report.events.find((e) => e.event_type === "created");
    const rawMax = createdEvent?.metadata?.max_scans;
    const maxScans = rawMax === null ? null : typeof rawMax === "number" ? rawMax : 1;
    const overLimit = maxScans !== null && scanNumber > maxScans;
    const alreadyScanned = overLimit;
    const scanWarnings = overLimit
      ? [`⚠️ SCAN LIMIT EXCEEDED: organiser allowed ${maxScans} scan${maxScans === 1 ? "" : "s"}, but this QR code has now been scanned ${scanNumber} times. Treat this pack as possibly opened or tampered with and investigate before use.`]
      : [];
    const { data: publicChain } = await supabase
      .from("public_chains")
      .select("*")
      .eq("chain_code", chain.chain_code)
      .maybeSingle();
    const { data: publicHandoffs } = await supabase
      .from("public_handoffs")
      .select("*")
      .eq("chain_code", chain.chain_code)
      .order("created_at", { ascending: true });

    return NextResponse.json({
      exists: true,
      chain: {
        chain_code: publicChain?.chain_code ?? chain.chain_code,
        item_description: publicChain?.item_description ?? chain.item_description,
        origin_location: publicChain?.origin_location ?? chain.origin_location,
        destination_location: publicChain?.destination_location ?? chain.destination_location,
        status: publicChain?.status ?? chain.status,
        sender_masked: publicChain?.sender_masked ?? maskPhone(chain.sender_phone),
        current_custodian: maskPhone(chain.current_custodian_phone),
        is_flagged: chain.is_flagged,
        created_at: publicChain?.created_at ?? chain.created_at,
        completed_at: publicChain?.completed_at ?? chain.completed_at,
      },
      integrity: report.integrity,
      pendingHandover: report.pendingHandover
        ? {
            to_phone: maskPhone(report.pendingHandover.to_phone),
            expires_at: report.pendingHandover.expires_at,
            is_final: report.pendingHandover.is_final,
          }
        : null,
      warnings: [...scanWarnings, ...report.warnings],
      sealedDocument: createdEvent?.metadata?.document_hash ? {
        name: createdEvent.metadata.document_name ?? null,
        sha256: createdEvent.metadata.document_hash,
        type: createdEvent.metadata.document_type ?? null,
        size: createdEvent.metadata.document_size ?? null,
        url: createdEvent.metadata.document_url ?? null,
      } : null,
      scan: { scanNumber, alreadyScanned, firstScan: scanNumber === 1, maxScans, remaining: maxScans === null ? null : Math.max(0, maxScans - scanNumber), overLimit },
      timeline: report.events.map((event) => ({
        sequence: event.sequence,
        event_type: event.event_type,
        confirmation_status: event.confirmation_status,
        from_phone: maskPhone(event.from_phone),
        to_phone: maskPhone(event.to_phone),
        event_hash: event.event_hash,
        prev_hash: event.prev_hash,
        created_at: event.created_at,
      })),
      legacyHandoffs: (publicHandoffs ?? []).map((handoff) => ({
        handler_masked: handoff.handler_masked,
        location_lat: handoff.location_lat,
        location_lng: handoff.location_lng,
        photo_url: handoff.photo_url,
        created_at: handoff.created_at,
      })),
      disclaimer:
        "Hash verification proves the digital custody record has not been altered since it was written. It does not by itself prove the physical item is authentic.",
    });
  } catch (error) {
    return jsonError(error);
  }
}
