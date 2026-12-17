import { env } from "./env";
import { getSupabaseAuthClient } from "./supabase-server";

export interface AdminUser {
  id: string;
  email: string;
}

/**
 * Validate the bearer token with Supabase Auth and enforce the ADMIN_EMAILS
 * allowlist server-side. Returns null for missing/invalid/non-admin tokens.
 */
export async function requireAdmin(request: Request): Promise<AdminUser | null> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  if (env.adminEmails.length === 0) return null;

  const supabase = getSupabaseAuthClient();
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user?.email) return null;

  const email = data.user.email.toLowerCase();
  if (!env.adminEmails.includes(email)) return null;
  return { id: data.user.id, email };
}
