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
 * Đóng dấu ngày giờ hệ thống lên ảnh (dải đen cuối ảnh, chữ trắng) rồi trả
 * về File JPEG mới. Ném lỗi nếu ảnh hỏng hoặc quá 5MB sau khi đóng dấu —
 * phía gọi phải loại file đó, không bao giờ gửi ảnh chưa đóng dấu.
 */
export async function stampInspectionPhoto(file: File, lines: string[]): Promise<File> {
  const bitmap = await loadBitmap(file);
  try {
    const scale = Math.min(1, STAMPED_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Thiết bị không hỗ trợ xử lý ảnh. Vui lòng chụp lại.");
    ctx.drawImage(bitmap, 0, 0, width, height);

    const barHeight = Math.round(height * 0.13);
    ctx.fillStyle = "rgba(0,0,0,0.72)";
    ctx.fillRect(0, height - barHeight, width, barHeight);
    ctx.fillStyle = "#ffffff";
    const fontSize = Math.max(14, Math.round(width * 0.027));
    ctx.font = `700 ${fontSize}px sans-serif`;
    ctx.textBaseline = "middle";
    lines.forEach((line, index) => {
      ctx.fillText(line, Math.round(fontSize * 0.7), height - barHeight + Math.round((barHeight / (lines.length + 1)) * (index + 1)));
    });

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob || blob.size === 0) throw new Error("Không đóng dấu được ảnh. Vui lòng chụp lại.");
    if (blob.size > STAMPED_MAX_BYTES) throw new Error("Ảnh quá nặng sau khi đóng dấu (trên 5MB). Vui lòng chụp lại.");
    const base = file.name.replace(/\.[^.]+$/, "").trim() || "inspection";
    return new File([blob], `${base}-stamped.jpg`, { type: "image/jpeg" });
  } finally {
    bitmap.close();
  }
}
