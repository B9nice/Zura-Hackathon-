import assert from "node:assert/strict";
import { test } from "node:test";
import { classifyMessage, pollMessages, type PollDeps } from "../lib/polling";
import type { TwilioMessage } from "../lib/twilio";

const SENDER = "whatsapp:+17372508034";

function msg(overrides: Partial<TwilioMessage>): TwilioMessage {
  return {
    sid: "SM0001",
    from: "whatsapp:+2349021656019",
    to: SENDER,
    body: "VERIFY: ZR-4829-XK",
    direction: "inbound",
    dateCreated: "2026-12-17T10:00:00Z",
    status: "received",
    ...overrides,
  };
}

test("classifies real commands from users as processable", () => {
  assert.deepEqual(classifyMessage(msg({}), SENDER), {
    kind: "command",
    senderPhone: "+2349021656019",
  });
  assert.equal(
    classifyMessage(msg({ body: "NEW CHAIN: Laptop FROM Lagos TO Abuja" }), SENDER).kind,
    "command",
  );
});

test("ignores join phrases, non-commands, outbound and self messages", () => {
  assert.equal(classifyMessage(msg({ body: "join twilio-trial" }), SENDER).kind, "ignore");
  assert.equal(classifyMessage(msg({ body: "hello, is my parcel ready?" }), SENDER).kind, "ignore");
  assert.equal(classifyMessage(msg({ direction: "outbound-api" }), SENDER).kind, "ignore");
  assert.equal(classifyMessage(msg({ to: "whatsapp:+2349021656019" }), SENDER).kind, "ignore");
  assert.equal(classifyMessage(msg({ from: SENDER }), SENDER).kind, "ignore");
});

/** In-memory claim store mimicking the unique-constraint insert-first claim. */
function fakeDeps(processedBodies: string[], replies: Array<[string, string]>): PollDeps & { claims: Set<string> } {
  const claims = new Set<string>();
  return {
    claims,
    claim: async (record) => {
      if (claims.has(record.messageSid)) return false;
      claims.add(record.messageSid);
      return true;
    },
    complete: async () => undefined,
    process: async (_from, body) => {
      processedBodies.push(body);
      return { reply: `reply to: ${body}`, chainCode: "ZR-4829-XK" };
    },
    reply: async (to, body) => {
      replies.push([to, body]);
      return { sent: true };
    },
  };
}

test("polling processes each MessageSid exactly once across runs", async () => {
  const processed: string[] = [];
  const replies: Array<[string, string]> = [];
  const deps = fakeDeps(processed, replies);
  const inbox = [msg({ sid: "SM1" }), msg({ sid: "SM2", body: "join twilio-trial" })];

  const first = await pollMessages(inbox, SENDER, deps);
  assert.equal(first.processed, 1);
  assert.equal(first.ignored, 1);
  assert.equal(first.duplicates, 0);
  assert.equal(first.repliesSent, 1);

  const second = await pollMessages(inbox, SENDER, deps);
  assert.equal(second.processed, 0);
  assert.equal(second.duplicates, 2);
  assert.deepEqual(processed, ["VERIFY: ZR-4829-XK"]);
  assert.equal(replies.length, 1);
});

test("concurrent pollers cannot double-process (insert-first claim)", async () => {
  const processed: string[] = [];
  const replies: Array<[string, string]> = [];
  const deps = fakeDeps(processed, replies);
  const inbox = [msg({ sid: "SM-RACE" })];

  const [a, b] = await Promise.all([
    pollMessages(inbox, SENDER, deps),
    pollMessages(inbox, SENDER, deps),
  ]);
  assert.equal(a.processed + b.processed, 1);
  assert.equal(a.duplicates + b.duplicates, 1);
  assert.equal(processed.length, 1);
});

test("messages are processed oldest first", async () => {
  const processed: string[] = [];
  const deps = fakeDeps(processed, []);
  await pollMessages(
    [
      msg({ sid: "SM-LATE", body: "CONFIRM: ZR-4829-XK", dateCreated: "2026-12-17T10:05:00Z" }),
      msg({ sid: "SM-EARLY", body: "NEW CHAIN: Laptop FROM Lagos TO Abuja", dateCreated: "2026-12-17T10:00:00Z" }),
    ],
    SENDER,
    deps,
  );
  assert.deepEqual(processed, ["NEW CHAIN: Laptop FROM Lagos TO Abuja", "CONFIRM: ZR-4829-XK"]);
});

test("a processing failure is recorded and never reprocessed", async () => {
  const claims = new Set<string>();
  const completions: Array<[string, string]> = [];
  const deps: PollDeps = {
    claim: async (record) => {
      if (claims.has(record.messageSid)) return false;
      claims.add(record.messageSid);
      return true;
    },
    complete: async (sid, status) => {
      completions.push([sid, status]);
    },
    process: async () => {
      throw new Error("database unavailable");
    },
    reply: async () => ({ sent: true }),
  };
  const summary = await pollMessages([msg({ sid: "SM-FAIL" })], SENDER, deps);
  assert.equal(summary.failures, 1);
  assert.deepEqual(completions, [["SM-FAIL", "failed"]]);

  const retry = await pollMessages([msg({ sid: "SM-FAIL" })], SENDER, deps);
  assert.equal(retry.duplicates, 1);
  assert.equal(retry.failures, 0);
});
