import { generateChainCode, normalizeChainCode } from "./codes";
import { computeEventHash, GENESIS_HASH, verifyHashChain, type IntegrityResult } from "./hash";
import { HELP_TEXT, parseCommand } from "./parser";
import { maskPhone, normalizePhone } from "./phone";
import { getSupabaseAdmin } from "./supabase-server";
import type { Chain, CommandSource, CustodyEvent, PendingHandover } from "./types";

export const PENDING_HANDOVER_TTL_HOURS = 24;

export interface CommandResult {
  reply: string;
  chainCode?: string;
  /** Outbound WhatsApp notification the caller may deliver (live Twilio only). */
  notification?: { to: string; body: string };
}

function db() {
  return getSupabaseAdmin();
}

function unwrap<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  if (result.data === null) throw new Error("Database returned no data.");
  return result.data;
}

export async function audit(
  action: string,
  source: CommandSource,
  actor: string | null,
  chainId: string | null,
  details: Record<string, unknown> = {},
): Promise<void> {
  const { error } = await db().from("audit_logs").insert({
    chain_id: chainId,
    actor,
    action,
    source,
    details,
  });
  if (error) console.error("audit insert failed", error.message);
}

export async function getChainByCode(code: string): Promise<Chain | null> {
  const normalized = normalizeChainCode(code);
  if (!normalized) return null;
  const { data, error } = await db().from("chains").select("*").eq("chain_code", normalized).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Chain | null) ?? null;
}

export async function getEvents(chainId: string): Promise<CustodyEvent[]> {
  const { data, error } = await db()
    .from("custody_events")
    .select("*")
    .eq("chain_id", chainId)
    .order("sequence", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as CustodyEvent[];
}

export async function getPendingHandover(chainId: string): Promise<PendingHandover | null> {
  const { data, error } = await db()
    .from("pending_handovers")
    .select("*")
    .eq("chain_id", chainId)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as PendingHandover | null) ?? null;
}

/**
 * Append a hash-linked custody event. Events are never updated or deleted
 * (enforced again by database triggers). Retries once on a sequence race.
 */
export async function appendEvent(
  chain: Chain,
  input: {
    eventType: string;
    actorPhone: string | null;
    fromPhone?: string | null;
    toPhone?: string | null;
    confirmationStatus?: string;
    evidenceUrl?: string | null;
    metadata?: Record<string, unknown>;
  },
): Promise<CustodyEvent> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const events = await getEvents(chain.id);
    const last = events[events.length - 1];
    const sequence = (last?.sequence ?? 0) + 1;
    const prevHash = last?.event_hash ?? GENESIS_HASH;
    const createdAt = new Date().toISOString();
    const metadata = input.metadata ?? {};
    const eventHash = computeEventHash(prevHash, {
      chain_code: chain.chain_code,
      sequence,
      event_type: input.eventType,
      actor_phone: input.actorPhone,
      from_phone: input.fromPhone ?? null,
      to_phone: input.toPhone ?? null,
      confirmation_status: input.confirmationStatus ?? "confirmed",
      created_at: createdAt,
      metadata,
    });

    const { data, error } = await db()
      .from("custody_events")
      .insert({
        chain_id: chain.id,
        chain_code: chain.chain_code,
        sequence,
        event_type: input.eventType,
        actor_phone: input.actorPhone,
        from_phone: input.fromPhone ?? null,
        to_phone: input.toPhone ?? null,
        confirmation_status: input.confirmationStatus ?? "confirmed",
        evidence_url: input.evidenceUrl ?? null,
        metadata,
        prev_hash: prevHash,
        event_hash: eventHash,
        created_at: createdAt,
      })
      .select("*")
      .single();

    if (!error && data) return data as CustodyEvent;
    if (error && !/duplicate|unique/i.test(error.message)) throw new Error(error.message);
  }
  throw new Error("Could not append custody event due to a sequence conflict. Please retry.");
}

async function flagChain(
  chain: Chain,
  source: CommandSource,
  actor: string | null,
  reason: string,
  details: Record<string, unknown> = {},
): Promise<Chain> {
  const updated = unwrap<Chain>(
    await db()
      .from("chains")
      .update({ is_flagged: true, flag_reason: reason, updated_at: new Date().toISOString() })
      .eq("id", chain.id)
      .select("*")
      .single(),
  );
  await appendEvent(updated, {
    eventType: "flagged",
    actorPhone: actor,
    confirmationStatus: "flagged",
    metadata: { reason, ...details },
  });
  await audit("suspicious_activity_flagged", source, actor, chain.id, { reason, ...details });
  return updated;
}

/** Lazily expire a pending handover older than the TTL and flag the chain. */
export async function expireStalePending(chain: Chain, source: CommandSource): Promise<Chain> {
  const pending = await getPendingHandover(chain.id);
  if (!pending || new Date(pending.expires_at).getTime() > Date.now()) return chain;

  await db()
    .from("pending_handovers")
    .update({ status: "expired" })
    .eq("id", pending.id)
    .eq("status", "pending");

  // Base-schema status stays 'active'/'completed'; a pending handover is
  // tracked in pending_handovers, not in chains.status.
  const updated = unwrap<Chain>(
    await db()
      .from("chains")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", chain.id)
      .select("*")
      .single(),
  );
  return flagChain(updated, source, null, "expired_pending_handover", {
    pending_handover_id: pending.id,
    to_phone: pending.to_phone,
    expires_at: pending.expires_at,
  });
}

export async function createChain(input: {
  item: string;
  origin: string;
  destination: string;
  senderPhone: string;
  source: CommandSource;
  receiverName?: string;
  receiverPhone?: string;
  transporterName?: string;
  transporterPhone?: string;
  vehicleDetails?: string;
  maxScans?: number | null;
  documentName?: string;
  documentHash?: string;
  documentType?: string;
  documentSize?: number;
  documentUrl?: string;
}): Promise<Chain> {
  const sender = normalizePhone(input.senderPhone);
  if (!sender) throw new Error("A valid sender phone number in international format is required.");
  const item = input.item.trim();
  const origin = input.origin.trim();
  const destination = input.destination.trim();
  if (item.length < 2 || origin.length < 2 || destination.length < 2) {
    throw new Error("Item, origin and destination are all required.");
  }
  if (item.length > 200 || origin.length > 120 || destination.length > 120) {
    throw new Error("Item, origin or destination is too long.");
  }

  const details = {
    receiver_name: input.receiverName?.trim().slice(0, 120) || null,
    receiver_phone: input.receiverPhone ? normalizePhone(input.receiverPhone) : null,
    transporter_name: input.transporterName?.trim().slice(0, 120) || null,
    transporter_phone: input.transporterPhone ? normalizePhone(input.transporterPhone) : null,
    vehicle_details: input.vehicleDetails?.trim().slice(0, 200) || null,
    // Organiser-chosen QR scan allowance. null = unlimited scans.
    max_scans: input.maxScans === null ? null : Math.min(1000, Math.max(1, Math.floor(input.maxScans ?? 1))),
    document_name: input.documentName?.slice(0, 200) || null,
    document_hash: input.documentHash || null,
    document_type: input.documentType || null,
    document_size: input.documentSize ?? null,
    document_url: input.documentUrl || null,
  };
  let chain: Chain | null = null;
  for (let attempt = 0; attempt < 8 && !chain; attempt += 1) {
    const base = {
      chain_code: generateChainCode(),
      item_description: item,
      sender_phone: sender,
      origin_location: origin,
      destination_location: destination,
      current_custodian_phone: sender,
      status: "active",
    };
    let { data, error } = await db().from("chains").insert({ ...base, ...details }).select("*").single();
    if (error && /column|schema cache/i.test(error.message)) {
      // Details columns not migrated yet: store details in the created
      // event metadata instead so nothing is lost.
      ({ data, error } = await db().from("chains").insert(base).select("*").single());
    }
    if (!error && data) chain = { ...(data as Chain), ...details };
    else if (error && !/duplicate|unique/i.test(error.message)) throw new Error(error.message);
  }
  if (!chain) throw new Error("Could not generate a unique chain code. Please retry.");

  await appendEvent(chain, {
    eventType: "created",
    actorPhone: sender,
    fromPhone: sender,
    toPhone: sender,
    metadata: { item, origin, destination, source: input.source, ...details },
  });
  await audit("chain_created", input.source, sender, chain.id, { code: chain.chain_code, item, origin, destination });
  return chain;
}

export async function initiateHandover(input: {
  code: string;
  fromPhone: string;
  toPhone: string;
  isFinal?: boolean;
  note?: string;
  source: CommandSource;
}): Promise<{ chain: Chain; pending: PendingHandover; notification: { to: string; body: string } }> {
  const from = normalizePhone(input.fromPhone);
  const to = normalizePhone(input.toPhone);
  if (!from || !to) throw new Error("Both phone numbers must be valid international numbers, e.g. +2348012345678.");
  if (from === to) throw new Error("You cannot hand an item over to yourself.");

  let chain = await getChainByCode(input.code);
  if (!chain) throw new Error(`No chain found with code ${input.code.toUpperCase()}.`);
  chain = await expireStalePending(chain, input.source);

  if (chain.status === "completed") {
    await flagChain(chain, input.source, from, "handover_attempt_on_completed_chain", { to_phone: to });
    throw new Error(`Chain ${chain.chain_code} is already completed. This attempt has been flagged.`);
  }
  if (chain.current_custodian_phone !== from) {
    await flagChain(chain, input.source, from, "unauthorized_transfer_attempt", {
      current_custodian: chain.current_custodian_phone,
      attempted_to: to,
    });
    throw new Error(
      `Unauthorized: only the current custodian (${maskPhone(chain.current_custodian_phone)}) can initiate a handover for ${chain.chain_code}. This attempt has been flagged.`,
    );
  }

  const existing = await getPendingHandover(chain.id);
  if (existing) {
    throw new Error(
      `Chain ${chain.chain_code} already has a pending handover to ${maskPhone(existing.to_phone)} awaiting confirmation.`,
    );
  }

  const expiresAt = new Date(Date.now() + PENDING_HANDOVER_TTL_HOURS * 3600_000).toISOString();
  const pending = unwrap<PendingHandover>(
    await db()
      .from("pending_handovers")
      .insert({
        chain_id: chain.id,
        from_phone: from,
        to_phone: to,
        status: "pending",
        is_final: Boolean(input.isFinal),
        note: input.note?.trim() || null,
        expires_at: expiresAt,
      })
      .select("*")
      .single(),
  );

  chain = unwrap<Chain>(
    await db()
      .from("chains")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", chain.id)
      .select("*")
      .single(),
  );

  await appendEvent(chain, {
    eventType: "handover_initiated",
    actorPhone: from,
    fromPhone: from,
    toPhone: to,
    confirmationStatus: "pending",
    metadata: { pending_handover_id: pending.id, is_final: Boolean(input.isFinal), expires_at: expiresAt },
  });
  await audit("handover_initiated", input.source, from, chain.id, {
    code: chain.chain_code,
    to_phone: to,
    is_final: Boolean(input.isFinal),
  });

  return {
    chain,
    pending,
    notification: {
      to,
      body:
        `Prova: You have been named the next custodian of "${chain.item_description}" (${chain.chain_code}), ` +
        `${chain.origin_location} → ${chain.destination_location}. Reply CONFIRM: ${chain.chain_code} to accept custody. ` +
        `This request expires in ${PENDING_HANDOVER_TTL_HOURS} hours.`,
    },
  };
}

export async function confirmHandover(input: {
  code: string;
  confirmerPhone: string;
  source: CommandSource;
}): Promise<{ chain: Chain; pending: PendingHandover }> {
  const confirmer = normalizePhone(input.confirmerPhone);
  if (!confirmer) throw new Error("A valid phone number is required to confirm receipt.");

  let chain = await getChainByCode(input.code);
  if (!chain) throw new Error(`No chain found with code ${input.code.toUpperCase()}.`);
  chain = await expireStalePending(chain, input.source);

  const pending = await getPendingHandover(chain.id);
  if (!pending) {
    const { data: recent } = await db()
      .from("pending_handovers")
      .select("*")
      .eq("chain_id", chain.id)
      .eq("status", "confirmed")
      .order("confirmed_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const recentConfirmed = recent as PendingHandover | null;
    if (recentConfirmed && recentConfirmed.to_phone === confirmer) {
      await flagChain(chain, input.source, confirmer, "duplicate_confirmation", {
        pending_handover_id: recentConfirmed.id,
      });
      throw new Error(`Custody of ${chain.chain_code} was already confirmed by you. This duplicate confirmation has been flagged.`);
    }
    await flagChain(chain, input.source, confirmer, "confirmation_without_pending_handover", {});
    throw new Error(`There is no pending handover for ${chain.chain_code} awaiting your confirmation. This attempt has been flagged.`);
  }

  if (pending.to_phone !== confirmer) {
    await flagChain(chain, input.source, confirmer, "wrong_confirmer", {
      expected_receiver: pending.to_phone,
      pending_handover_id: pending.id,
    });
    throw new Error(
      `Unauthorized: only the intended receiver (${maskPhone(pending.to_phone)}) can confirm ${chain.chain_code}. This attempt has been flagged.`,
    );
  }

  const confirmedAt = new Date().toISOString();
  const confirmed = unwrap<PendingHandover>(
    await db()
      .from("pending_handovers")
      .update({ status: "confirmed", confirmed_at: confirmedAt })
      .eq("id", pending.id)
      .eq("status", "pending")
      .select("*")
      .single(),
  );

  chain = unwrap<Chain>(
    await db()
      .from("chains")
      .update({
        current_custodian_phone: confirmer,
        status: pending.is_final ? "completed" : "active",
        completed_at: pending.is_final ? confirmedAt : chain.completed_at,
        updated_at: confirmedAt,
      })
      .eq("id", chain.id)
      .select("*")
      .single(),
  );

  await appendEvent(chain, {
    eventType: pending.is_final ? "delivery_completed" : "handover_confirmed",
    actorPhone: confirmer,
    fromPhone: pending.from_phone,
    toPhone: confirmer,
    metadata: { pending_handover_id: pending.id, is_final: pending.is_final },
  });
  await audit(pending.is_final ? "delivery_confirmed" : "handover_confirmed", input.source, confirmer, chain.id, {
    code: chain.chain_code,
    from_phone: pending.from_phone,
  });
  return { chain, pending: confirmed };
}

export async function completeChain(input: {
  code: string;
  actorPhone: string;
  source: CommandSource;
}): Promise<Chain> {
  const actor = normalizePhone(input.actorPhone);
  if (!actor) throw new Error("A valid phone number is required.");
  let chain = await getChainByCode(input.code);
  if (!chain) throw new Error(`No chain found with code ${input.code.toUpperCase()}.`);
  chain = await expireStalePending(chain, input.source);
  if (chain.status === "completed") return chain;
  if (chain.current_custodian_phone !== actor) {
    await flagChain(chain, input.source, actor, "unauthorized_completion_attempt", {});
    throw new Error("Only the current custodian can mark this chain completed. This attempt has been flagged.");
  }
  if (await getPendingHandover(chain.id)) {
    throw new Error("A handover is still pending confirmation; it must be confirmed or expire before completion.");
  }
  const now = new Date().toISOString();
  chain = unwrap<Chain>(
    await db()
      .from("chains")
      .update({ status: "completed", completed_at: now, updated_at: now })
      .eq("id", chain.id)
      .select("*")
      .single(),
  );
  await appendEvent(chain, { eventType: "delivery_completed", actorPhone: actor, fromPhone: actor, toPhone: actor });
  await audit("delivery_confirmed", input.source, actor, chain.id, { code: chain.chain_code, via: "complete_action" });
  return chain;
}

export interface VerificationReport {
  exists: boolean;
  chain: Chain | null;
  integrity: IntegrityResult | null;
  pendingHandover: PendingHandover | null;
  warnings: string[];
  latestConfirmedEvent: CustodyEvent | null;
  events: CustodyEvent[];
}

export async function verifyChain(code: string, source: CommandSource, actor: string | null): Promise<VerificationReport> {
  let chain = await getChainByCode(code);
  if (!chain) {
    await audit("verification_attempt", source, actor, null, { code: code.toUpperCase(), found: false });
    return { exists: false, chain: null, integrity: null, pendingHandover: null, warnings: ["Chain code not found."], latestConfirmedEvent: null, events: [] };
  }
  chain = await expireStalePending(chain, source);
  const events = await getEvents(chain.id);
  const pending = await getPendingHandover(chain.id);
  const integrity = verifyHashChain(
    events.map((event) => ({ ...event, chain_code: chain!.chain_code })),
  );
  const warnings: string[] = [];
  if (!integrity.valid) warnings.push(...integrity.problems);
  if (pending) warnings.push(`Unresolved pending handover to ${maskPhone(pending.to_phone)} (expires ${new Date(pending.expires_at).toUTCString()}).`);
  if (chain.is_flagged) warnings.push(`Chain is flagged: ${chain.flag_reason ?? "suspicious activity"}.`);

  const latestConfirmedEvent =
    [...events].reverse().find((event) => ["handover_confirmed", "delivery_completed", "created"].includes(event.event_type)) ?? null;

  await audit("verification_attempt", source, actor, chain.id, {
    code: chain.chain_code,
    found: true,
    integrity_valid: integrity.valid,
    warnings: warnings.length,
  });

  return { exists: true, chain, integrity, pendingHandover: pending, warnings, latestConfirmedEvent, events };
}

function statusLabel(status: Chain["status"]): string {
  return {
    active: "Active",
    completed: "Completed / delivered",
  }[status];
}


// ------------------------------------------------------------- LOG flow
// Multi-message evidence logging from the base schema: LOG: CODE starts a
// pending_logs row; the handler then sends coordinates ("6.5244,3.3792")
// and a photo (URL, or WhatsApp media via the webhook). When both exist, a
// legacy handoffs row is written (its NOT NULL photo/location columns are
// satisfied) plus a hash-linked custody event. custody_events remains the
// primary custody record.
export interface PendingLog {
  phone: string;
  chain_code: string;
  photo_url: string | null;
  location_lat: number | null;
  location_lng: number | null;
  expires_at: string;
}

const LOG_TTL_MINUTES = 30;

async function handleLogInput(input: {
  fromPhone: string;
  source: CommandSource;
  code?: string;
  latitude?: number | null;
  longitude?: number | null;
  photoUrl?: string | null;
}): Promise<CommandResult> {
  const { fromPhone, source } = input;
  const { data: existingData } = await db()
    .from("pending_logs")
    .select("*")
    .eq("phone", fromPhone)
    .maybeSingle();
  let pending = existingData as PendingLog | null;
  if (pending && new Date(pending.expires_at).getTime() <= Date.now()) {
    await db().from("pending_logs").delete().eq("phone", fromPhone);
    pending = null;
  }

  const code = input.code ?? pending?.chain_code;
  if (!code) {
    return {
      reply:
        "Prova: No LOG is in progress for your number. Start with LOG: ZR-4829-XK, then send your location coordinates and a photo.",
    };
  }
  const chain = await getChainByCode(code);
  if (!chain) return { reply: `Prova: No chain found with code ${code.toUpperCase()}.` };

  const merged: PendingLog = {
    phone: fromPhone,
    chain_code: chain.chain_code,
    photo_url: input.photoUrl ?? (pending?.chain_code === chain.chain_code ? pending.photo_url : null),
    location_lat: input.latitude ?? (pending?.chain_code === chain.chain_code ? pending.location_lat : null),
    location_lng: input.longitude ?? (pending?.chain_code === chain.chain_code ? pending.location_lng : null),
    expires_at: new Date(Date.now() + LOG_TTL_MINUTES * 60_000).toISOString(),
  };

  const hasLocation = merged.location_lat !== null && merged.location_lng !== null;
  const hasPhoto = Boolean(merged.photo_url);

  if (hasLocation && hasPhoto) {
    const { error: handoffError } = await db().from("handoffs").insert({
      chain_code: chain.chain_code,
      handler_phone: fromPhone,
      location_lat: merged.location_lat,
      location_lng: merged.location_lng,
      photo_url: merged.photo_url,
    });
    if (handoffError) throw new Error(handoffError.message);
    await appendEvent(chain, {
      eventType: "evidence_attached",
      actorPhone: fromPhone,
      metadata: {
        legacy_handoff: true,
        location_lat: merged.location_lat,
        location_lng: merged.location_lng,
        photo_url: merged.photo_url,
        via: "log_flow",
      },
    });
    await audit("evidence_attached", source, fromPhone, chain.id, {
      code: chain.chain_code,
      via: "log_flow",
    });
    await db().from("pending_logs").delete().eq("phone", fromPhone);
    return {
      chainCode: chain.chain_code,
      reply: `✅ LOG recorded for ${chain.chain_code}: photo and location (${merged.location_lat}, ${merged.location_lng}) attached to the custody record.`,
    };
  }

  const { error: upsertError } = await db().from("pending_logs").upsert(merged, { onConflict: "phone" });
  if (upsertError) throw new Error(upsertError.message);

  const needed = [
    !hasLocation && "your location coordinates (e.g. 6.5244,3.3792)",
    !hasPhoto && "a photo (send the photo, or a photo link)",
  ].filter(Boolean);
  return {
    chainCode: chain.chain_code,
    reply:
      `📍 LOG started for ${chain.chain_code} (${chain.item_description}). ` +
      `Still needed: ${needed.join(" and ")}. This LOG expires in ${LOG_TTL_MINUTES} minutes.`,
  };
}

export async function processCommand(input: {
  fromPhone: string;
  body: string;
  source: CommandSource;
  /** WhatsApp media/location attachments (webhook MediaUrl0 / Latitude / Longitude). */
  mediaUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}): Promise<CommandResult> {
  const from = normalizePhone(input.fromPhone);
  if (!from) return { reply: "Prova: We could not read your phone number. Please try again." };
  const command = parseCommand(input.body);

  // Media/location attachments continue an in-progress LOG flow.
  if (input.mediaUrl || (input.latitude != null && input.longitude != null)) {
    try {
      return await handleLogInput({
        fromPhone: from,
        source: input.source,
        code: command.type === "log" ? command.code : undefined,
        latitude: input.latitude ?? (command.type === "log" ? command.latitude : null),
        longitude: input.longitude ?? (command.type === "log" ? command.longitude : null),
        photoUrl: input.mediaUrl ?? (command.type === "log" ? command.photoUrl : null),
      });
    } catch (error) {
      return { reply: `Prova: ${error instanceof Error ? error.message : "LOG failed."}` };
    }
  }

  try {
    switch (command.type) {
      case "help":
        return { reply: HELP_TEXT };
      case "log":
        return await handleLogInput({
          fromPhone: from,
          source: input.source,
          code: command.code,
          latitude: command.latitude,
          longitude: command.longitude,
          photoUrl: command.photoUrl,
        });
      case "coordinates":
        return await handleLogInput({
          fromPhone: from,
          source: input.source,
          latitude: command.latitude,
          longitude: command.longitude,
        });
      case "photo_url":
        return await handleLogInput({
          fromPhone: from,
          source: input.source,
          photoUrl: command.photoUrl,
        });
      case "unknown":
        return { reply: `Prova: I did not understand that command.\n\n${HELP_TEXT}` };
      case "new_chain": {
        const chain = await createChain({ ...command, senderPhone: from, source: input.source });
        return {
          chainCode: chain.chain_code,
          reply:
            `✅ Prova chain created.\nCode: ${chain.chain_code}\nItem: ${chain.item_description}\n` +
            `Route: ${chain.origin_location} → ${chain.destination_location}\nCurrent custodian: ${from}\n` +
            `To hand over, send: HANDOVER: ${chain.chain_code} TO +234XXXXXXXXXX`,
        };
      }
      case "status": {
        const report = await verifyChain(command.code, input.source, from);
        if (!report.exists || !report.chain) return { reply: `Prova: No chain found with code ${command.code}.` };
        const chain = report.chain;
        const latest = report.latestConfirmedEvent;
        return {
          chainCode: chain.chain_code,
          reply:
            `📦 ${chain.chain_code} — ${chain.item_description}\nRoute: ${chain.origin_location} → ${chain.destination_location}\n` +
            `Status: ${statusLabel(chain.status)}\nCurrent custodian: ${chain.current_custodian_phone}\n` +
            `Latest verified handover: ${latest ? `${latest.event_type.replace(/_/g, " ")} at ${new Date(latest.created_at).toUTCString()}` : "none yet"}` +
            (report.pendingHandover ? `\nAwaiting confirmation from ${maskPhone(report.pendingHandover.to_phone)}.` : ""),
        };
      }
      case "handover": {
        const result = await initiateHandover({
          code: command.code,
          fromPhone: from,
          toPhone: command.toPhone,
          isFinal: command.isFinal,
          source: input.source,
        });
        return {
          chainCode: result.chain.chain_code,
          notification: result.notification,
          reply:
            `🔄 Handover initiated for ${result.chain.chain_code} to ${command.toPhone}. ` +
            `Custody will change only after they reply CONFIRM: ${result.chain.chain_code}. ` +
            `This request expires in ${PENDING_HANDOVER_TTL_HOURS} hours.`,
        };
      }
      case "confirm": {
        const result = await confirmHandover({ code: command.code, confirmerPhone: from, source: input.source });
        return {
          chainCode: result.chain.chain_code,
          reply:
            result.chain.status === "completed"
              ? `✅ Delivery confirmed. ${result.chain.chain_code} (${result.chain.item_description}) is now completed at ${result.chain.destination_location}.`
              : `✅ Receipt confirmed. You are now the custodian of ${result.chain.chain_code} (${result.chain.item_description}).`,
        };
      }
      case "verify": {
        const report = await verifyChain(command.code, input.source, from);
        if (!report.exists || !report.chain) {
          return { reply: `Prova VERIFY: ❌ No chain exists with code ${command.code}.` };
        }
        const chain = report.chain;
        return {
          chainCode: chain.chain_code,
          reply:
            `Prova VERIFY: ${report.warnings.length ? "⚠️" : "✅"} ${chain.chain_code} exists.\n` +
            `Item: ${chain.item_description} (${chain.origin_location} → ${chain.destination_location})\nStatus: ${statusLabel(chain.status)}\n` +
            `Record integrity: ${report.integrity?.valid ? `hash chain valid (${report.integrity.checkedEvents} events)` : "FAILED — see warnings"}\n` +
            (report.warnings.length ? `Warnings:\n• ${report.warnings.join("\n• ")}\n` : "No unresolved handovers or integrity warnings.\n") +
            `Note: hash verification proves the digital record is unaltered; it does not by itself prove the physical item is authentic.`,
        };
      }
    }
  } catch (error) {
    return { reply: `Prova: ${error instanceof Error ? error.message : "Something went wrong. Please try again."}` };
  }
}
