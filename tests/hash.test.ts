import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canonicalStringify,
  computeEventHash,
  GENESIS_HASH,
  verifyHashChain,
  type HashableEvent,
  type StoredEvent,
} from "../lib/hash";

function makeEvent(sequence: number, prevHash: string, overrides: Partial<HashableEvent> = {}): StoredEvent {
  const base: HashableEvent = {
    chain_code: "ZR-4829-XK",
    sequence,
    event_type: sequence === 1 ? "created" : "handover_confirmed",
    actor_phone: "+2349021656019",
    from_phone: "+2349021656019",
    to_phone: "+2348012345678",
    confirmation_status: "confirmed",
    created_at: `2026-12-17T10:0${sequence}:00.000Z`,
    metadata: { origin: "Lagos", destination: "Abuja" },
    ...overrides,
  };
  return { ...base, prev_hash: prevHash, event_hash: computeEventHash(prevHash, base) };
}

test("canonical stringify is key-order independent", () => {
  assert.equal(
    canonicalStringify({ b: 1, a: { d: 2, c: 3 } }),
    canonicalStringify({ a: { c: 3, d: 2 }, b: 1 }),
  );
});

test("a well-formed hash chain verifies", () => {
  const first = makeEvent(1, GENESIS_HASH);
  const second = makeEvent(2, first.event_hash);
  const third = makeEvent(3, second.event_hash, { event_type: "delivery_completed" });
  const result = verifyHashChain([third, first, second]); // order should not matter
  assert.equal(result.valid, true);
  assert.equal(result.checkedEvents, 3);
  assert.deepEqual(result.problems, []);
});

test("tampering with a historical event is detected", () => {
  const first = makeEvent(1, GENESIS_HASH);
  const second = makeEvent(2, first.event_hash);
  const tampered = { ...first, to_phone: "+2349999999999" };
  const result = verifyHashChain([tampered, second]);
  assert.equal(result.valid, false);
  assert.ok(result.problems.some((problem) => /tampering|recomputed/.test(problem)));
});

test("breaking the prev_hash link is detected", () => {
  const first = makeEvent(1, GENESIS_HASH);
  const second = makeEvent(2, "f".repeat(64));
  const result = verifyHashChain([first, second]);
  assert.equal(result.valid, false);
  assert.ok(result.problems.some((problem) => /prev_hash/.test(problem)));
});

test("a missing event (sequence gap) is detected", () => {
  const first = makeEvent(1, GENESIS_HASH);
  const third = makeEvent(3, first.event_hash);
  const result = verifyHashChain([first, third]);
  assert.equal(result.valid, false);
  assert.ok(result.problems.some((problem) => /Sequence gap/.test(problem)));
});

test("different metadata produces different hashes", () => {
  const a = makeEvent(1, GENESIS_HASH, { metadata: { reason: "duplicate_confirmation" } });
  const b = makeEvent(1, GENESIS_HASH, { metadata: { reason: "wrong_confirmer" } });
  assert.notEqual(a.event_hash, b.event_hash);
});
