/**
 * Central environment access. Secrets are read only in server code and are
 * never exposed to the browser. Nothing here is hardcoded: a missing value
 * produces a clear setup state instead of a fake success.
 */
export const env = {
  supabaseUrl:
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "",
  supabasePublishableKey:
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.PUBLISHABLE_KEY ??
    "",
  // Server-only. Supports the new secret key and legacy/alternate names
  // already used in the Vercel project (SECRET_KEY, service_role).
  supabaseSecretKey:
    process.env.SUPABASE_SECRET_KEY ??
    process.env.SECRET_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    "",
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID ?? "",
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN ?? "",
  twilioWhatsAppFrom:
    process.env.TWILIO_WHATSAPP_FROM ??
    process.env.TWILIO_WHATSAPP_NUMBER ??
    "",
  adminEmails: (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean),
  appUrl: (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, ""),
  // Server-only secret authorising cron calls to POST /api/whatsapp/poll.
  cronSecret: process.env.CRON_SECRET ?? "",
  twilioContentSid: process.env.TWILIO_CONTENT_SID ?? "",
};

export function isPlaceholder(value: string): boolean {
  return !value || /replace_me|your-|example/i.test(value);
}

export interface SetupStatus {
  supabaseUrl: boolean;
  supabasePublishableKey: boolean;
  supabaseSecretKey: boolean;
  supabaseConfigured: boolean;
  twilioAccountSid: boolean;
  twilioAuthToken: boolean;
  twilioWhatsAppFrom: boolean;
  twilioConfigured: boolean;
  adminEmails: boolean;
  appUrl: boolean;
  cronSecret: boolean;
}

export function getSetupStatus(): SetupStatus {
  const supabaseUrl = !isPlaceholder(env.supabaseUrl);
  const supabasePublishableKey = !isPlaceholder(env.supabasePublishableKey);
  const supabaseSecretKey = !isPlaceholder(env.supabaseSecretKey);
  const twilioAccountSid = !isPlaceholder(env.twilioAccountSid);
  const twilioAuthToken = !isPlaceholder(env.twilioAuthToken);
  const twilioWhatsAppFrom = !isPlaceholder(env.twilioWhatsAppFrom);
  return {
    supabaseUrl,
    supabasePublishableKey,
    supabaseSecretKey,
    supabaseConfigured: supabaseUrl && supabasePublishableKey && supabaseSecretKey,
    twilioAccountSid,
    twilioAuthToken,
    twilioWhatsAppFrom,
    twilioConfigured: twilioAccountSid && twilioAuthToken && twilioWhatsAppFrom,
    adminEmails: env.adminEmails.length > 0,
    appUrl: !isPlaceholder(env.appUrl),
    cronSecret: !isPlaceholder(env.cronSecret),
  };
}

export class SetupError extends Error {
  readonly code = "setup_required";
  constructor(message: string) {
    super(message);
    this.name = "SetupError";
  }
}

export function requireSupabaseServer(): void {
  const status = getSetupStatus();
  if (!status.supabaseConfigured) {
    const missing = [
      !status.supabaseUrl && "NEXT_PUBLIC_SUPABASE_URL",
      !status.supabasePublishableKey && "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      !status.supabaseSecretKey && "SUPABASE_SECRET_KEY",
    ].filter(Boolean);
    throw new SetupError(
      `Supabase is not configured yet. Missing environment variable(s): ${missing.join(", ")}. See README setup steps.`,
    );
  }
}
