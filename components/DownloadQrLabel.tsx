"use client";

export default function DownloadQrLabel({
  code, item, origin, destination,
}: { code: string; item?: string; origin?: string; destination?: string }) {
  async function download() {
    const qr = new Image();
    qr.crossOrigin = "anonymous";
    qr.src = `/api/qr/${code}`;
    await qr.decode();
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
    ctx.beginPath(); ctx.roundRect(190, 195, 520, 520, 28); ctx.fill();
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
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `prova-${code}.png`;
    a.click();
  }
  return (
    <button type="button" className="btn btn-primary btn-small" onClick={download}>
      ⬇ Download QR label
    </button>
  );
}
