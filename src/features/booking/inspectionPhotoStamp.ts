import i18n from "@/i18n";

export async function stampInspectionPhoto(file: File, bookingCode: string, type: "CheckIn" | "CheckOut") {
  const capturedAt = new Date().toISOString();
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(i18n.t("booking:errors.imageRead", { name: file.name })));
      image.src = url;
    });
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error(i18n.t("booking:errors.watermarkUnsupported"));
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const time = new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    }).format(new Date(capturedAt));
    const lines = [`MoveVN | ${bookingCode} | ${type === "CheckIn" ? "CHECK-IN" : "CHECK-OUT"}`, i18n.t("booking:inspection.watermarkLine", { time, defaultValue: "CHỤP ẢNH: {{time}} (UTC+07:00)" })];
    let font = Math.max(8, Math.round(canvas.width * 0.024));
    const margin = Math.round(canvas.width * 0.02);
    const available = canvas.width - margin * 2;
    ctx.font = `700 ${font}px sans-serif`;
    while (font > 8 && Math.max(...lines.map(line => ctx.measureText(line).width)) > available - font) {
      ctx.font = `700 ${--font}px sans-serif`;
    }
    const padding = Math.round(font * 0.6), lineHeight = Math.round(font * 1.5);
    const width = Math.min(available, Math.ceil(Math.max(...lines.map(line => ctx.measureText(line).width))) + padding * 2);
    const height = lineHeight * lines.length + padding * 2;
    const x = Math.max(0, canvas.width - width - margin), y = Math.max(0, canvas.height - height - margin);
    ctx.fillStyle = "rgba(0,0,0,0.7)";
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = "#fff";
    ctx.textBaseline = "top";
    lines.forEach((line, index) => ctx.fillText(line, x + padding, y + padding + index * lineHeight, Math.max(1, width - padding * 2)));
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(result => result ? resolve(result) : reject(new Error(i18n.t("booking:errors.watermarkFailed"))), "image/jpeg", 0.9));
    return { file: new File([blob], `${file.name.replace(/\.[^.]+$/, "")}-watermark.jpg`, { type: "image/jpeg" }), capturedAt };
  } finally { URL.revokeObjectURL(url); }
}
