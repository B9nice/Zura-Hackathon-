import { NextResponse } from "next/server";
import { getChainByCode, getEvents, getPendingHandover } from "@/lib/custody";
import { jsonError } from "@/lib/http";
import { maskPhone } from "@/lib/phone";

export const dynamic = "force-dynamic";

/** Public tracking search by chain ID. Does NOT count as a QR scan. */
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await params;
    const chain = await getChainByCode(code);
    if (!chain) return NextResponse.json({ exists: false, code: code.toUpperCase() }, { status: 404 });
    const events = await getEvents(chain.id);
    const pending = await getPendingHandover(chain.id);
    const last = events[events.length - 1] ?? null;
    const ageHours = last ? (Date.now() - new Date(last.created_at).getTime()) / 3600000 : 0;
    const missing =
      chain.status === "active" && (Boolean(pending && new Date(pending.expires_at) < new Date()) || ageHours > 72);
    return NextResponse.json({
      exists: true,
      chain: {
        chain_code: chain.chain_code,
        item_description: chain.item_description,
        origin_location: chain.origin_location,
        destination_location: chain.destination_location,
        status: chain.status,
        current_custodian: maskPhone(chain.current_custodian_phone),
        is_flagged: chain.is_flagged,
        created_at: chain.created_at,
        completed_at: chain.completed_at,
      },
      details: {
        receiver_name: chain.receiver_name ?? (events[0]?.metadata?.receiver_name as string | undefined) ?? null,
        receiver_phone: maskPhone(chain.receiver_phone ?? (events[0]?.metadata?.receiver_phone as string | undefined) ?? null),
        transporter_name: chain.transporter_name ?? (events[0]?.metadata?.transporter_name as string | undefined) ?? null,
        transporter_phone: maskPhone(chain.transporter_phone ?? (events[0]?.metadata?.transporter_phone as string | undefined) ?? null),
        vehicle_details: chain.vehicle_details ?? (events[0]?.metadata?.vehicle_details as string | undefined) ?? null,
      },
      missing,
      missingReason: missing
        ? pending && new Date(pending.expires_at) < new Date()
          ? "Handover was never confirmed and has expired — this item may be missing or diverted."
          : "No movement recorded for over 72 hours — check on this item."
        : null,
      pendingHandover: pending
        ? { to_phone: maskPhone(pending.to_phone), expires_at: pending.expires_at }
        : null,
      timeline: events.map((e) => ({
        sequence: e.sequence,
        event_type: e.event_type,
        confirmation_status: e.confirmation_status,
        from_phone: maskPhone(e.from_phone),
        to_phone: maskPhone(e.to_phone),
        created_at: e.created_at,
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}
