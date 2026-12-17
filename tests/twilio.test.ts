import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { escapeXml, twiml, validateTwilioSignature } from "../lib/twilio";

const URL_UNDER_TEST = "https://chaintrace.example.vercel.app/api/whatsapp/webhook";
const TOKEN = "test-auth-token-not-a-real-secret";
const PARAMS = {
  From: "whatsapp:+2349021656019",
  To: "whatsapp:+17372508034",
  Body: "VERIFY: ZR-4829-XK",
};

function sign(url: string, params: Record<string, string>, token: string): string {
  const data = url + Object.keys(params).sort().map((key) => `${key}${params[key]}`).join("");
  return createHmac("sha1", token).update(data).digest("base64");
}

test("accepts a correctly signed Twilio webhook", () => {
  const signature = sign(URL_UNDER_TEST, PARAMS, TOKEN);
  assert.equal(validateTwilioSignature(URL_UNDER_TEST, PARAMS, signature, TOKEN), true);
});

test("rejects tampered params, wrong URL and missing signature", () => {
  const signature = sign(URL_UNDER_TEST, PARAMS, TOKEN);
  assert.equal(
    validateTwilioSignature(URL_UNDER_TEST, { ...PARAMS, Body: "CONFIRM: ZR-4829-XK" }, signature, TOKEN),
    false,
  );
  assert.equal(validateTwilioSignature("https://evil.example/hook", PARAMS, signature, TOKEN), false);
  assert.equal(validateTwilioSignature(URL_UNDER_TEST, PARAMS, null, TOKEN), false);
  assert.equal(validateTwilioSignature(URL_UNDER_TEST, PARAMS, signature, "wrong-token"), false);
});

test("TwiML escapes XML-sensitive characters", () => {
  assert.equal(escapeXml(`a & b <c> "d"`), "a &amp; b &lt;c&gt; &quot;d&quot;");
  assert.match(twiml("Lagos → Abuja & beyond"), /Lagos → Abuja &amp; beyond/);
});
