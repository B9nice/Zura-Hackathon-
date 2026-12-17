import assert from "node:assert/strict";
import { test } from "node:test";
import { CHAIN_CODE_PATTERN, generateChainCode, normalizeChainCode } from "../lib/codes";
import { maskPhone, normalizePhone } from "../lib/phone";

test("normalises Nigerian local numbers to E.164", () => {
  assert.equal(normalizePhone("09021656019"), "+2349021656019");
  assert.equal(normalizePhone("2349021656019"), "+2349021656019");
  assert.equal(normalizePhone("+234 902 165 6019"), "+2349021656019");
});

test("strips the Twilio whatsapp: prefix", () => {
  assert.equal(normalizePhone("whatsapp:+2349021656019"), "+2349021656019");
  assert.equal(normalizePhone("whatsapp:+17372508034"), "+17372508034");
});

test("rejects implausible numbers", () => {
  assert.equal(normalizePhone(""), null);
  assert.equal(normalizePhone(null), null);
  assert.equal(normalizePhone("123"), null);
  assert.equal(normalizePhone("not a number"), null);
});

test("masks phone numbers for public display", () => {
  assert.equal(maskPhone("+2349021656019"), "+234 ••• ••• 6019");
  assert.equal(maskPhone(null), "—");
});

test("generated chain codes match the ZR-4829-XK format", () => {
  for (let i = 0; i < 200; i += 1) {
    assert.match(generateChainCode(), CHAIN_CODE_PATTERN);
  }
});

test("normalises and validates chain codes", () => {
  assert.equal(normalizeChainCode(" zr-4829-xk "), "ZR-4829-XK");
  assert.equal(normalizeChainCode("ZR4829XK"), null);
  assert.equal(normalizeChainCode(""), null);
});
