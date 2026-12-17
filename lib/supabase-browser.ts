import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let browserClient: SupabaseClient | null = null;

export function getBrowserSupabaseConfig(): { url: string; publishableKey: string; configured: boolean } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    "";
  const configured = Boolean(url && publishableKey && !/replace_me/i.test(publishableKey));
  return { url, publishableKey, configured };
}

export function getSupabaseBrowser(): SupabaseClient | null {
  const { url, publishableKey, configured } = getBrowserSupabaseConfig();
  if (!configured) return null;
  if (!browserClient) browserClient = createClient(url, publishableKey);
  return browserClient;
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const supabase = getSupabaseBrowser();
  const session = supabase ? (await supabase.auth.getSession()).data.session : null;
  const headers = new Headers(init.headers);
  if (session?.access_token) headers.set("Authorization", `Bearer ${session.access_token}`);
  if (init.body && typeof init.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return fetch(path, { ...init, headers });
}

export async function apiJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await apiFetch(path, init);
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data?.error || `Request failed (${response.status}).`);
  }
  return data;
}
