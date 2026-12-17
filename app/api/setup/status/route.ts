import { NextResponse } from "next/server";
import { getSetupStatus } from "@/lib/env";
import { getSupabaseAdmin } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

/** Boolean configuration state only — never returns secret values. */
export async function GET() {
  const status = getSetupStatus();
  let databaseReady = false;
  let databaseMessage = status.supabaseConfigured
    ? "Checking database tables…"
    : "Supabase environment variables are incomplete.";

  if (status.supabaseConfigured) {
    try {
      const { error } = await getSupabaseAdmin().from("chains").select("id").limit(1);
      if (error) {
        databaseMessage = /does not exist|schema cache|Could not find/i.test(error.message)
          ? "Connected to Supabase, but tables are missing. The base schema is already run; run only supabase/migration_chaintrace.sql in the SQL Editor."
          : `Supabase query failed: ${error.message}`;
      } else {
        databaseReady = true;
        databaseMessage = "Supabase connected and CHAINTRACE tables found.";
      }
    } catch (error) {
      databaseMessage = error instanceof Error ? error.message : "Database check failed.";
    }
  }

  return NextResponse.json({ ...status, databaseReady, databaseMessage });
}
