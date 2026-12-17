import QRCode from "qrcode";
import { normalizeChainCode } from "@/lib/codes";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

/** QR image encoding the public verification URL for a chain code. */
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const normalized = normalizeChainCode(code);
  if (!normalized) return new Response("Invalid chain code.", { status: 400 });

  const base = env.appUrl || new URL(request.url).origin;
  const verifyUrl = `${base}/verify/${normalized}`;
  const png = await QRCode.toBuffer(verifyUrl, {
    type: "png",
    width: 720,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#140526", light: "#ffffff" },
  });

  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=86400",
      "Content-Disposition": `inline; filename="chaintrace-${normalized}.png"`,
    },
  });
}
