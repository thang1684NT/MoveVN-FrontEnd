import { useEffect, useRef, useState } from "react";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";

export default function InspectionCamera({ onCapture, disabled, remaining, title = "Chụp ảnh biên bản" }: {
  onCapture: (files: File[]) => Promise<void>; disabled?: boolean; remaining: number; title?: string;
}) {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const lock = useRef(false);
  useEffect(() => {
    if (!open) return;
    let disposed = false;
    let stream: MediaStream | undefined;
    setReady(false); setError("");
    if (!navigator.mediaDevices?.getUserMedia) { setError("Camera cần kết nối HTTPS và quyền truy cập camera. Hãy mở bằng thiết bị có camera."); return; }
    void navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false }).then(media => {
      if (disposed) { media.getTracks().forEach(track => track.stop()); return; }
      stream = media;
      if (video.current) { video.current.srcObject = media; void video.current.play().catch(() => { if (!disposed) setError("Không phát được camera. Đóng rồi mở lại camera."); }); }
    }).catch(() => { if (!disposed) setError("Không mở được camera. Kiểm tra quyền camera và thiết bị rồi thử lại."); });
    return () => { disposed = true; stream?.getTracks().forEach(track => track.stop()); };
  }, [open]);
  async function capture() {
    if (!video.current || !ready || lock.current || remaining <= 0) return;
    lock.current = true; setBusy(true); setError("");
    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.current.videoWidth; canvas.height = video.current.videoHeight;
      const context = canvas.getContext("2d");
      if (!context || !canvas.width || !canvas.height) throw new Error("Camera chưa sẵn sàng.");
      context.drawImage(video.current, 0, 0);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("Không chụp được ảnh.")), "image/jpeg", 0.9));
      await onCapture([new File([blob], `camera-${Date.now()}.jpg`, { type: "image/jpeg" })]);
    } catch { setError("Không chụp hoặc xử lý được ảnh. Vui lòng chụp lại."); }
    finally { lock.current = false; setBusy(false); }
  }
  return <>
    <Button variant="secondary" disabled={disabled || remaining <= 0} onClick={() => setOpen(true)}>Chụp ảnh xe</Button>
    <Modal isOpen={open} title={title} onClose={() => { if (!busy) setOpen(false); }}>
      <div className="space-y-4">
        <video ref={video} autoPlay playsInline muted aria-label="Camera chụp ảnh xe" onLoadedData={() => setReady(true)} className="max-h-[55dvh] w-full rounded-lg bg-black" />
        <p className="text-sm text-text-secondary">Chụp trực tiếp; ảnh được gắn ngày giờ và mã booking. Còn {remaining} ảnh.</p>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <Button disabled={!ready || remaining <= 0 || disabled} isLoading={busy} onClick={() => void capture()}>Chụp và lưu ảnh</Button>
        <Button variant="ghost" disabled={busy} onClick={() => setOpen(false)}>Xem ảnh đã chụp</Button>
      </div>
    </Modal>
  </>;
}
