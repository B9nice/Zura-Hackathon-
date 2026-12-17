/**
 * Normalise a phone number to E.164 (+234...).
 * Accepts Twilio's `whatsapp:+234...` form, Nigerian local form (0902...),
 * bare international digits (234...), and spaced/dashed variants.
 * Returns null when the result is not a plausible E.164 number.
 */
export function normalizePhone(input: string | null | undefined): string | null {
  if (!input) return null;
  let value = String(input).trim();
  value = value.replace(/^whatsapp:/i, "").trim();
  const hasPlus = value.startsWith("+");
  const digits = value.replace(/\D/g, "");
  if (!digits) return null;

  let e164: string;
  if (hasPlus) {
    e164 = `+${digits}`;
  } else if (digits.startsWith("0") && digits.length === 11) {
    // Nigerian local format, e.g. 09021656019 -> +2349021656019
    e164 = `+234${digits.slice(1)}`;
  } else if (digits.startsWith("234") && digits.length === 13) {
    e164 = `+${digits}`;
  } else {
    e164 = `+${digits}`;
  }

  return /^\+[1-9]\d{7,14}$/.test(e164) ? e164 : null;
}

export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return "—";
  const normalized = normalizePhone(phone) ?? phone;
  if (normalized.length <= 7) return normalized;
  return `${normalized.slice(0, 4)} ••• ••• ${normalized.slice(-4)}`;
}
