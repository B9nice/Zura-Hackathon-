import { NextResponse } from "next/server";
import { SetupError } from "./env";

export function jsonError(error: unknown, fallbackStatus = 500): NextResponse {
  if (error instanceof SetupError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: 503 });
  }
  const message = error instanceof Error ? error.message : "Unexpected server error.";
  // Surface missing-table errors as setup guidance instead of a raw DB dump.
  if (/relation .* does not exist|Could not find the table|schema cache/i.test(message)) {
    return NextResponse.json(
      {
        error:
          "Database tables were not found. The base schema is already run; run only supabase/migration_chaintrace.sql in the Supabase SQL Editor, then reload.",
        code: "setup_required",
      },
      { status: 503 },
    );
  }
  console.error(error);
  return NextResponse.json({ error: message }, { status: fallbackStatus });
}

export function badRequest(message: string): NextResponse {
  return NextResponse.json({ error: message }, { status: 400 });
}

export function unauthorized(message = "Sign in with an authorised admin account."): NextResponse {
  return NextResponse.json({ error: message }, { status: 401 });
}

export async function readJson<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new Error("Request body must be valid JSON.");
  }
}
