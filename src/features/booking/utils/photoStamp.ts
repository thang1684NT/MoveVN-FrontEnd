export const STAMPED_MAX_EDGE = 1600;
export const STAMPED_MAX_BYTES = 5 * 1024 * 1024;

async function loadBitmap(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Không đọc được ảnh. Vui lòng chụp lại."));
        el.src = url;
      });
      return await createImageBitmap(img);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

/**
 * Đóng dấu ngày giờ hệ thống lên ảnh (nhãn nhỏ góc phải, chữ trắng) rồi trả
 * về File JPEG mới. Ném lỗi nếu ảnh hỏng hoặc quá 5MB sau khi đóng dấu —
 * phía gọi phải loại file đó, không bao giờ gửi ảnh chưa đóng dấu.
 */
export async function stampInspectionPhoto(file: File, lines: string[]): Promise<File> {
  const bitmap = await loadBitmap(file);
  try {
    const scale = Math.min(1, STAMPED_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const blob = await drawStampedBitmap(bitmap, width, height, lines);
    if (!blob || blob.size === 0) throw new Error("Không đóng dấu được ảnh. Vui lòng chụp lại.");
    if (blob.size > STAMPED_MAX_BYTES) throw new Error("Ảnh quá nặng sau khi đóng dấu (trên 5MB). Vui lòng chụp lại.");
    const base = file.name.replace(/\.[^.]+$/, "").trim() || "inspection";
    return new File([blob], `${base}-stamped.jpg`, { type: "image/jpeg" });
  } finally {
    bitmap.close();
  }
}

/** Nhãn nhỏ góc phải dưới thay cho dải full ngang — đỡ che ảnh gốc. */
export async function drawStampedBitmap(
  bitmap: ImageBitmap,
  width: number,
  height: number,
  lines: string[],
): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Thiết bị không hỗ trợ xử lý ảnh. Vui lòng chụp lại.");
  ctx.drawImage(bitmap, 0, 0, width, height);
  drawCornerPill(ctx, width, height, lines);
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
}

export function drawCornerPill(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  lines: string[],
): void {
  const fontSize = Math.max(13, Math.round(width * 0.024));
  const lineHeight = Math.round(fontSize * 1.45);
  const padX = Math.round(fontSize * 0.7);
  const padY = Math.round(fontSize * 0.55);
  const margin = Math.round(width * 0.02);
  ctx.font = `700 ${fontSize}px sans-serif`;
  const textWidth = Math.max(...lines.map((line) => ctx.measureText(line).width));
  const pillWidth = Math.ceil(textWidth) + padX * 2;
  const pillHeight = lineHeight * lines.length + padY * 2;
  const x = Math.max(0, width - pillWidth - margin);
  const y = Math.max(0, height - pillHeight - margin);
  ctx.fillStyle = "rgba(0,0,0,0.62)";
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, pillWidth, pillHeight, Math.round(fontSize * 0.45));
  } else {
    ctx.rect(x, y, pillWidth, pillHeight);
  }
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "middle";
  lines.forEach((line, index) => {
    ctx.fillText(line, x + padX, y + padY + lineHeight * index + lineHeight / 2);
  });
}
