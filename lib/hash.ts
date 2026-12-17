import { createHash } from "node:crypto";

export const GENESIS_HASH = "0".repeat(64);

export interface HashableEvent {
  chain_code: string;
  sequence: number;
  event_type: string;
  actor_phone: string | null;
  from_phone: string | null;
  to_phone: string | null;
  confirmation_status: string;
  created_at: string; // ISO timestamp, fixed before hashing
  metadata: Record<string, unknown>;
}

/** Deterministic JSON: object keys sorted recursively. */
export function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(canonicalStringify).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalStringify(v)}`).join(",")}}`;
}

/**
 * SHA-256 over prev_hash + canonical event JSON. This proves the digital
 * record has not been altered since it was written; it does NOT prove the
 * physical item is authentic.
 */
export function computeEventHash(prevHash: string, event: HashableEvent): string {
  return createHash("sha256").update(`${prevHash}.${canonicalStringify(event)}`).digest("hex");
}

export interface StoredEvent extends HashableEvent {
  prev_hash: string;
  event_hash: string;
}

export interface IntegrityResult {
  valid: boolean;
  checkedEvents: number;
  problems: string[];
}

export function verifyHashChain(events: StoredEvent[]): IntegrityResult {
  const problems: string[] = [];
  const sorted = [...events].sort((a, b) => a.sequence - b.sequence);
  let expectedPrev = GENESIS_HASH;

  sorted.forEach((event, index) => {
    const expectedSequence = index + 1;
    if (event.sequence !== expectedSequence) {
      problems.push(`Sequence gap: expected ${expectedSequence}, found ${event.sequence}.`);
    }
    if (event.prev_hash !== expectedPrev) {
      problems.push(`Event ${event.sequence}: prev_hash does not match the previous event hash.`);
    }
    const recomputed = computeEventHash(event.prev_hash, {
      chain_code: event.chain_code,
      sequence: event.sequence,
      event_type: event.event_type,
      actor_phone: event.actor_phone,
      from_phone: event.from_phone,
      to_phone: event.to_phone,
      confirmation_status: event.confirmation_status,
      created_at: new Date(event.created_at).toISOString(),
      metadata: event.metadata ?? {},
    });
    if (recomputed !== event.event_hash) {
      problems.push(`Event ${event.sequence}: stored hash does not match recomputed hash (possible tampering).`);
    }
    expectedPrev = event.event_hash;
  });

  return { valid: problems.length === 0, checkedEvents: sorted.length, problems };
}
