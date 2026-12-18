"use client";

export default function DownloadQrLabel({
  code, item, origin, destination,
}: { code: string; item?: string; origin?: string; destination?: string }) {
  async function download() {
    const qr = new Image();
    await new Promise<void>((resolve, reject) => {
      qr.onload = () => resolve();
      qr.onerror = () => reject(new Error("QR failed to load"));
      qr.src = `/api/qr/${code}`;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 900; canvas.height = 1150;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#050505"; ctx.fillRect(0, 0, 900, 1150);
    ctx.strokeStyle = "#b6e61e"; ctx.lineWidth = 10;
    ctx.strokeRect(24, 24, 852, 1102);
    ctx.fillStyle = "#b6e61e"; ctx.textAlign = "center";
    ctx.font = "900 64px Arial"; ctx.fillText("PROVA", 450, 115);
    ctx.fillStyle = "#ffffff"; ctx.font = "400 30px Arial";
    ctx.fillText("Proof, not promises.", 450, 158);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(190, 195, 520, 520);
    ctx.drawImage(qr, 215, 220, 470, 470);
    ctx.fillStyle = "#b6e61e"; ctx.font = "900 72px Arial";
    ctx.fillText(code, 450, 805);
    ctx.fillStyle = "#ffffff"; ctx.font = "700 34px Arial";
    const title = (item || "Sealed pack").slice(0, 42);
    ctx.fillText(title, 450, 865);
    ctx.font = "400 30px Arial"; ctx.fillStyle = "#cfcfcf";
    if (origin || destination) ctx.fillText(`${origin || ""} → ${destination || ""}`.slice(0, 48), 450, 915);
    ctx.font = "400 27px Arial";
    ctx.fillText("Scan only at delivery. Extra scans are flagged.", 450, 975);
    ctx.fillStyle = "#b6e61e"; ctx.font = "700 28px Arial";
    ctx.fillText(`getprova.vercel.app/verify/${code}`, 450, 1045);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `prova-${code}.png`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }, "image/png");
  }
  return (
    <button type="button" className="btn btn-primary btn-small" onClick={download}>
      ⬇ Download QR label
    </button>
  );
}
