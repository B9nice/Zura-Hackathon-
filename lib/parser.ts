import { normalizeChainCode } from "./codes";
import { normalizePhone } from "./phone";

export type ParsedCommand =
  | { type: "new_chain"; item: string; origin: string; destination: string }
  | { type: "status"; code: string }
  | { type: "handover"; code: string; toPhone: string; isFinal: boolean }
  | { type: "confirm"; code: string }
  | { type: "verify"; code: string }
  | { type: "log"; code: string; latitude: number | null; longitude: number | null; photoUrl: string | null }
  | { type: "coordinates"; latitude: number; longitude: number }
  | { type: "photo_url"; photoUrl: string }
  | { type: "help" }
  | { type: "unknown"; raw: string };

export const HELP_TEXT = [
  "CHAINTRACE commands:",
  "• NEW CHAIN: Laptop FROM Lagos TO Abuja",
  "• STATUS: ZR-4829-XK",
  "• HANDOVER: ZR-4829-XK TO +2348012345678",
  "• CONFIRM: ZR-4829-XK",
  "• VERIFY: ZR-4829-XK",
  "• LOG: ZR-4829-XK  (then send location coordinates and a photo link)",
].join("\n");

export function parseCoordinates(text: string): { latitude: number; longitude: number } | null {
  const match = text.trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!match) return null;
  const latitude = Number(match[1]);
  const longitude = Number(match[2]);
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;
  return { latitude, longitude };
}

function clean(value: string): string {
  return value.replace(/\s+/g, " ").trim().replace(/[.;]+$/, "").trim();
}

/**
 * Parse a WhatsApp command. Case-insensitive keywords; tolerant of extra
 * whitespace. `HANDOVER ... FINAL` (or `... DELIVERY`) marks final delivery.
 */
export function parseCommand(rawInput: string): ParsedCommand {
  const raw = String(rawInput ?? "").trim();
  if (!raw) return { type: "unknown", raw };
  const text = raw.replace(/\s+/g, " ");

  if (/^(help|menu|commands?)\b/i.test(text)) return { type: "help" };

  let match = text.match(/^new\s+chain\s*:\s*(.+?)\s+from\s+(.+?)\s+to\s+(.+)$/i);
  if (match) {
    const item = clean(match[1]);
    const origin = clean(match[2]);
    const destination = clean(match[3]);
    if (item && origin && destination) return { type: "new_chain", item, origin, destination };
    return { type: "unknown", raw };
  }

  match = text.match(/^handover\s*:\s*([A-Za-z]{2}-\d{4}-[A-Za-z]{2})\s+to\s+(\+?[\d\s-]{7,20})(\s+(final|delivery|delivered))?\s*$/i);
  if (match) {
    const code = normalizeChainCode(match[1]);
    const toPhone = normalizePhone(match[2]);
    if (code && toPhone) return { type: "handover", code, toPhone, isFinal: Boolean(match[3]) };
    return { type: "unknown", raw };
  }

  // LOG flow (base-schema pending_logs): LOG: CODE, optionally with
  // coordinates and/or a photo URL in the same message.
  match = text.match(/^log\s*:\s*([A-Za-z]{2}-\d{4}-[A-Za-z]{2})\b(.*)$/i);
  if (match) {
    const code = normalizeChainCode(match[1]);
    if (!code) return { type: "unknown", raw };
    const rest = match[2] ?? "";
    const coordMatch = rest.match(/(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/);
    const coords = coordMatch ? parseCoordinates(`${coordMatch[1]},${coordMatch[2]}`) : null;
    const urlMatch = rest.match(/https?:\/\/\S+/i);
    return {
      type: "log",
      code,
      latitude: coords?.latitude ?? null,
      longitude: coords?.longitude ?? null,
      photoUrl: urlMatch ? urlMatch[0] : null,
    };
  }

  const coordsOnly = parseCoordinates(text);
  if (coordsOnly) return { type: "coordinates", ...coordsOnly };

  if (/^https?:\/\/\S+$/i.test(text)) return { type: "photo_url", photoUrl: text };

  match = text.match(/^(status|confirm|verify)\s*:\s*([A-Za-z]{2}-\d{4}-[A-Za-z]{2})\s*$/i);
  if (match) {
    const code = normalizeChainCode(match[2]);
    if (!code) return { type: "unknown", raw };
    const verb = match[1].toLowerCase() as "status" | "confirm" | "verify";
    return { type: verb, code };
  }

  return { type: "unknown", raw };
}
