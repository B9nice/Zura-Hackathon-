import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCommand } from "../lib/parser";

test("parses NEW CHAIN with item, origin and destination", () => {
  assert.deepEqual(parseCommand("NEW CHAIN: Laptop FROM Lagos TO Abuja"), {
    type: "new_chain",
    item: "Laptop",
    origin: "Lagos",
    destination: "Abuja",
  });
});

test("NEW CHAIN is case-insensitive and keeps multi-word places", () => {
  assert.deepEqual(parseCommand("new chain: Medical samples from Port Harcourt to Abuja FCT"), {
    type: "new_chain",
    item: "Medical samples",
    origin: "Port Harcourt",
    destination: "Abuja FCT",
  });
});

test("parses STATUS, CONFIRM and VERIFY with normalised codes", () => {
  assert.deepEqual(parseCommand("STATUS: zr-4829-xk"), { type: "status", code: "ZR-4829-XK" });
  assert.deepEqual(parseCommand("CONFIRM: ZR-4829-XK"), { type: "confirm", code: "ZR-4829-XK" });
  assert.deepEqual(parseCommand("VERIFY: ZR-4829-XK"), { type: "verify", code: "ZR-4829-XK" });
});

test("parses HANDOVER with Nigerian local number and final flag", () => {
  assert.deepEqual(parseCommand("HANDOVER: ZR-4829-XK TO 08012345678"), {
    type: "handover",
    code: "ZR-4829-XK",
    toPhone: "+2348012345678",
    isFinal: false,
  });
  assert.deepEqual(parseCommand("HANDOVER: ZR-4829-XK TO +234 801 234 5678 FINAL"), {
    type: "handover",
    code: "ZR-4829-XK",
    toPhone: "+2348012345678",
    isFinal: true,
  });
});

test("rejects malformed commands as unknown", () => {
  assert.equal(parseCommand("STATUS: not-a-code").type, "unknown");
  assert.equal(parseCommand("NEW CHAIN: Laptop Lagos Abuja").type, "unknown");
  assert.equal(parseCommand("HANDOVER: ZR-4829-XK").type, "unknown");
  assert.equal(parseCommand("").type, "unknown");
  assert.equal(parseCommand("hello there").type, "unknown");
});

test("parses LOG initiation and one-shot LOG with coordinates + photo", () => {
  assert.deepEqual(parseCommand("LOG: ZR-4829-XK"), {
    type: "log",
    code: "ZR-4829-XK",
    latitude: null,
    longitude: null,
    photoUrl: null,
  });
  assert.deepEqual(parseCommand("LOG: ZR-4829-XK 6.5244,3.3792 https://example.com/photo.jpg"), {
    type: "log",
    code: "ZR-4829-XK",
    latitude: 6.5244,
    longitude: 3.3792,
    photoUrl: "https://example.com/photo.jpg",
  });
});

test("parses LOG continuation messages: coordinates and photo URL", () => {
  assert.deepEqual(parseCommand("6.5244, 3.3792"), {
    type: "coordinates",
    latitude: 6.5244,
    longitude: 3.3792,
  });
  assert.deepEqual(parseCommand("https://example.com/photo.jpg"), {
    type: "photo_url",
    photoUrl: "https://example.com/photo.jpg",
  });
  assert.equal(parseCommand("999,999").type, "unknown");
});

test("parses HELP", () => {
  assert.deepEqual(parseCommand("help"), { type: "help" });
});
