import { randomInt } from "node:crypto";

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // no I/O, avoids visual confusion

/** Generate a human-readable chain code such as ZR-4829-XK. */
export function generateChainCode(): string {
  const pick = () => LETTERS[randomInt(LETTERS.length)];
  const digits = String(randomInt(0, 10000)).padStart(4, "0");
  return `${pick()}${pick()}-${digits}-${pick()}${pick()}`;
}

export const CHAIN_CODE_PATTERN = /^[A-Z]{2}-\d{4}-[A-Z]{2}$/;

export function normalizeChainCode(input: string | null | undefined): string | null {
  if (!input) return null;
  const code = String(input).trim().toUpperCase();
  return CHAIN_CODE_PATTERN.test(code) ? code : null;
}
