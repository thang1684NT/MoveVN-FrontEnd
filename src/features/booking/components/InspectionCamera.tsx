import { useEffect, useRef, useState, type ReactNode } from "react";
import { Camera } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";

export default function InspectionCamera({ onCapture, disabled, remaining, title, guidance, single = false, inline = false, placeholder, hasPhoto = false }: {
  onCapture: (files: File[]) => Promise<void>; disabled?: boolean; remaining: number; title?: string; guidance?: string; single?: boolean;
  inline?: boolean; placeholder?: ReactNode; hasPhoto?: boolean;
}) {
  const { t } = useTranslation("booking");
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(false);
  const [cameraAttempt, setCameraAttempt] = useState(0);
  const [error, setError] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const lock = useRef(false);
  useEffect(() => {
    if (!open) return;
    let disposed = false;
    let stream: MediaStream | undefined;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let finishDelay: (() => void) | undefined;
    const preview = video.current;
    setReady(false); setError("");
    if (!navigator.mediaDevices?.getUserMedia || !preview) { setOpening(false); setError(t("inspection.camera.httpsError")); return; }
    setOpening(true);

    async function startCamera() {
      let preferRearCamera = true;
      for (let attempt = 0; attempt < 4 && !disposed; attempt++) {
        let media: MediaStream;
        try {
          media = await navigator.mediaDevices.getUserMedia({ video: preferRearCamera ? { facingMode: { ideal: "environment" } } : true, audio: false });
        } catch (cause) {
          if (disposed) return;
          const name = cause instanceof Error ? cause.name : "";
          // A recently released camera may still be busy at the OS/browser level.
          // Permission denials and missing devices need user action, not repeated prompts.
          const transient = ["NotReadableError", "TrackStartError", "AbortError"].includes(name);
          const constraintsRejected = name === "OverconstrainedError" && preferRearCamera;
          if ((!transient && !constraintsRejected) || attempt === 3) {
            setOpening(false); setError(t("inspection.camera.openError")); return;
          }
          if (constraintsRejected) preferRearCamera = false;
          await new Promise<void>(resolve => {
            finishDelay = resolve;
            retryTimer = setTimeout(resolve, 250 * 2 ** attempt);
          });
          continue;
        }
        if (disposed) { media.getTracks().forEach(track => track.stop()); return; }
        stream = media;
        preview!.srcObject = media;
        try {
          await preview!.play();
          if (!disposed) {
            setOpening(false);
            setReady(preview!.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && preview!.videoWidth > 0);
          }
        } catch {
          media.getTracks().forEach(track => track.stop());
          if (!disposed) {
            preview!.srcObject = null;
            setReady(false); setOpening(false); setError(t("inspection.camera.playError"));
          }
        }
        return;
      }
    }
    void startCamera();
    return () => {
      disposed = true;
      clearTimeout(retryTimer); finishDelay?.();
      preview.pause(); preview.srcObject = null;
      stream?.getTracks().forEach(track => track.stop());
    };
  }, [open, cameraAttempt, t]);
  async function capture() {
    if (!video.current || !ready || lock.current || remaining <= 0) return;
    // The shutter becomes disabled while encoding; keep Escape/Tab inside its dialog.
    if (inline) video.current.closest<HTMLElement>('[role="dialog"]')?.focus();
    lock.current = true; setBusy(true); setError("");
    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.current.videoWidth; canvas.height = video.current.videoHeight;
      const context = canvas.getContext("2d");
      if (!context || !canvas.width || !canvas.height) throw new Error(t("inspection.camera.notReady"));
      context.drawImage(video.current, 0, 0);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error(t("errors.captureFailed"))), "image/jpeg", 0.9));
      await onCapture([new File([blob], `camera-${Date.now()}.jpg`, { type: "image/jpeg" })]);
      if (single) setOpen(false);
    } catch { setError(t("inspection.camera.captureError")); }
    finally { lock.current = false; setBusy(false); }
  }
  const preview = <video ref={video} autoPlay playsInline muted aria-label={t("inspection.camera.aria")} onLoadedData={() => setReady(true)} onCanPlay={() => setReady(true)} className="max-h-[55dvh] w-full rounded-lg bg-black" />;
  if (inline) return <div className="handover-camera">
    <div className={`handover-camera-stage${open ? " is-live" : ""}${hasPhoto && !open ? " has-photo" : ""}`}>
      {open ? preview : placeholder}
      {!hasPhoto || open ? <><span className="handover-camera-tag"><Camera size={14} aria-hidden="true" />{t("bookingGuide:frame")}</span><span className="handover-camera-frame" aria-hidden="true" /><p className="handover-camera-hint">{t("bookingGuide:frameHint")}</p></> : null}
    </div>
    {opening ? <p role="status" className="handover-camera-status">{t("inspection.camera.starting")}</p> : null}
    {error ? <p role="alert" className="handover-camera-error">{error}</p> : null}
    {error ? <Button variant="secondary" disabled={opening || busy} onClick={() => setCameraAttempt(attempt => attempt + 1)}>{t("inspection.camera.retry")}</Button> : null}
    <Button className="handover-photo-capture" disabled={disabled || remaining <= 0 || (open && !ready)} isLoading={busy} onClick={() => open ? void capture() : setOpen(true)}>
      <Camera size={18} aria-hidden="true" />{open ? t("inspection.camera.capture") : hasPhoto ? t("bookingGuide:retake") : t("inspection.camera.button")}
    </Button>
  </div>;
  return <>
    <Button variant="secondary" disabled={disabled || remaining <= 0} onClick={() => setOpen(true)}>{t("inspection.camera.button")}</Button>
    <Modal isOpen={open} title={title ?? t("inspection.camera.title")} onClose={() => { if (!busy) setOpen(false); }}>
      <div className="space-y-4">
        {guidance ? <p className="text-sm text-text-secondary">{guidance}</p> : null}
        {preview}
        {opening ? <p role="status" className="text-sm text-text-secondary">{t("inspection.camera.starting")}</p> : null}
        <p className="text-sm text-text-secondary">{t("inspection.camera.hint", { count: remaining })}</p>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {error ? <Button variant="secondary" disabled={opening || busy} onClick={() => setCameraAttempt(attempt => attempt + 1)}>{t("inspection.camera.retry")}</Button> : null}
        <Button disabled={!ready || remaining <= 0 || disabled} isLoading={busy} onClick={() => void capture()}>{t("inspection.camera.capture")}</Button>
        <Button variant="ghost" disabled={busy} onClick={() => setOpen(false)}>{t("inspection.camera.viewCaptured")}</Button>
      </div>
    </Modal>
  </>;
}
