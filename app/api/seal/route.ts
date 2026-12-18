import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { createChain } from "@/lib/custody";
import { env } from "@/lib/env";
import { randomUUID } from "crypto";
import { getSupabaseAdmin } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

/**
 * Seal a real document/product: organiser uploads the exam paper image,
 * PDF or product photo. Prova hashes the exact file (SHA-256) and creates
 * a chain ID + QR. The original file is NOT stored publicly, so an exam
 * paper cannot leak from Prova storage; the hash proves later whether a
 * presented file is the exact sealed original.
 */
export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const file = form.get("file");
    const item = String(form.get("item") ?? "").trim();
    const origin = String(form.get("origin") ?? "").trim();
    const destination = String(form.get("destination") ?? "").trim();
    const senderPhone = String(form.get("senderPhone") ?? "").trim();
    const receiverName = String(form.get("receiverName") ?? "").trim();
    const receiverPhone = String(form.get("receiverPhone") ?? "").trim();
    const transporterName = String(form.get("transporterName") ?? "").trim();
    const transporterPhone = String(form.get("transporterPhone") ?? "").trim();
    const vehicleDetails = String(form.get("vehicleDetails") ?? "").trim();
    const maxScansRaw = String(form.get("maxScans") ?? "1");
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "Upload the exam paper image, PDF or product photo first." }, { status: 400 });
    }
    if (file.size > 15 * 1024 * 1024) {
      return NextResponse.json({ error: "File is too large (max 15 MB)." }, { status: 400 });
    }
    if (!item || !origin || !destination || !senderPhone) {
      return NextResponse.json({ error: "Item name, from, to and sender phone are required." }, { status: 400 });
    }
    const bytes = Buffer.from(await file.arrayBuffer());
    const fileHash = createHash("sha256").update(bytes).digest("hex");
    const showDocument = String(form.get("showDocument") ?? "") === "true";
    let documentUrl: string | undefined;
    if (showDocument) {
      const ext = (file.name.split(".").pop() || "bin").replace(/[^a-z0-9]/gi, "").slice(0, 8) || "bin";
      const path = `sealed-public/${randomUUID()}.${ext}`;
      const supabase = getSupabaseAdmin();
      const { error } = await supabase.storage.from("handoff-photos")
        .upload(path, bytes, { contentType: file.type || "application/octet-stream", upsert: false });
      if (error) throw new Error(error.message);
      documentUrl = supabase.storage.from("handoff-photos").getPublicUrl(path).data.publicUrl;
    }
    const chain = await createChain({
      item, origin, destination, senderPhone, source: "public",
      receiverName: receiverName || undefined,
      receiverPhone: receiverPhone || undefined,
      transporterName: transporterName || undefined,
      transporterPhone: transporterPhone || undefined,
      vehicleDetails: vehicleDetails || undefined,
      maxScans: maxScansRaw === "unlimited" ? null : Number(maxScansRaw),
      documentName: file.name,
      documentHash: fileHash,
      documentType: file.type || "application/octet-stream",
      documentSize: file.size,
      documentUrl,
    });
    const base = env.appUrl.replace(/\/$/, "");
    return NextResponse.json({
      chain,
      fileHash,
      verifyUrl: `${base}/verify/${chain.chain_code}`,
      trackUrl: `${base}/track?code=${chain.chain_code}`,
      qrUrl: `${base}/api/qr/${chain.chain_code}`,
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Sealing failed" }, { status: 400 });
  }
}
