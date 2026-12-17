import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env, requireSupabaseServer } from "./env";

let adminClient: SupabaseClient | null = null;

/**
 * Server-only Supabase client using the secret key. It bypasses RLS, so it
 * must only be used in API routes after our own authorization checks.
 */
export function getSupabaseAdmin(): SupabaseClient {
  requireSupabaseServer();
  if (!adminClient) {
    adminClient = createClient(env.supabaseUrl, env.supabaseSecretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return adminClient;
}

/** Client for validating a user's access token against Supabase Auth. */
export function getSupabaseAuthClient(): SupabaseClient {
  requireSupabaseServer();
  return createClient(env.supabaseUrl, env.supabasePublishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
