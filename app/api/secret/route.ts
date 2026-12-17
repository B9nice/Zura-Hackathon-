import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getSupabaseAdmin } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

/**
 * Stores an already-encrypted secret payload (ciphertext only).
 * The decryption key never reaches the server: it lives in the QR
 * code's URL fragment (#...), which browsers do not send.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { ciphertext?: string };
    if (!body.ciphertext || typeof body.ciphertext !== "string") {
      return NextResponse.json({ error: "ciphertext is required" }, { status: 400 });
    }
    if (body.ciphertext.length > 12_000_000) {
      return NextResponse.json({ error: "File is too large (max about 8 MB)." }, { status: 400 });
    }
    const id = randomUUID();
    const path = `secrets/${id}.bin`;
    const bytes = Buffer.from(body.ciphertext, "base64");
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.storage
      .from("handoff-photos")
      .upload(path, bytes, { contentType: "application/octet-stream", upsert: false });
    if (error) throw new Error(error.message);
    const { data } = supabase.storage.from("handoff-photos").getPublicUrl(path);
    // Record that a secret QR was created (no content, no key).
    await supabase.from("audit_logs").insert({
      action: "secret_qr_created",
      actor: "prova-secret",
      source: "public",
      details: { secret_id: id },
    });
    return NextResponse.json({ id, url: data.publicUrl });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Upload failed" },
      { status: 500 },
    );
  }
}
