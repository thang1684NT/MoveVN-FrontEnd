import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";

export default function InspectionCamera({ onCapture, disabled, remaining, title }: {
  onCapture: (files: File[]) => Promise<void>; disabled?: boolean; remaining: number; title?: string;
}) {
  const { t } = useTranslation("booking");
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
    if (!navigator.mediaDevices?.getUserMedia) { setError(t("inspection.camera.httpsError")); return; }
    void navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false }).then(media => {
      if (disposed) { media.getTracks().forEach(track => track.stop()); return; }
      stream = media;
      if (video.current) { video.current.srcObject = media; void video.current.play().catch(() => { if (!disposed) setError(t("inspection.camera.playError")); }); }
    }).catch(() => { if (!disposed) setError(t("inspection.camera.openError")); });
    return () => { disposed = true; stream?.getTracks().forEach(track => track.stop()); };
  }, [open, t]);
  async function capture() {
    if (!video.current || !ready || lock.current || remaining <= 0) return;
    lock.current = true; setBusy(true); setError("");
    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.current.videoWidth; canvas.height = video.current.videoHeight;
      const context = canvas.getContext("2d");
      if (!context || !canvas.width || !canvas.height) throw new Error(t("inspection.camera.notReady"));
      context.drawImage(video.current, 0, 0);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error(t("errors.captureFailed"))), "image/jpeg", 0.9));
      await onCapture([new File([blob], `camera-${Date.now()}.jpg`, { type: "image/jpeg" })]);
    } catch { setError(t("inspection.camera.captureError")); }
    finally { lock.current = false; setBusy(false); }
  }
  return <>
    <Button variant="secondary" disabled={disabled || remaining <= 0} onClick={() => setOpen(true)}>{t("inspection.camera.button")}</Button>
    <Modal isOpen={open} title={title ?? t("inspection.camera.title")} onClose={() => { if (!busy) setOpen(false); }}>
      <div className="space-y-4">
        <video ref={video} autoPlay playsInline muted aria-label={t("inspection.camera.aria")} onLoadedData={() => setReady(true)} className="max-h-[55dvh] w-full rounded-lg bg-black" />
        <p className="text-sm text-text-secondary">{t("inspection.camera.hint", { count: remaining })}</p>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <Button disabled={!ready || remaining <= 0 || disabled} isLoading={busy} onClick={() => void capture()}>{t("inspection.camera.capture")}</Button>
        <Button variant="ghost" disabled={busy} onClick={() => setOpen(false)}>{t("inspection.camera.viewCaptured")}</Button>
      </div>
    </Modal>
  </>;
}
