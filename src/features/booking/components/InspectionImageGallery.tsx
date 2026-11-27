import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import Modal from "@/components/common/Modal";
import type { CheckInOutImageResponse } from "../types";

function displayUrl(original: string) {
  try {
    const url = new URL(original);
    return url.protocol === "https:" && url.hostname === "res.cloudinary.com"
      ? original.replace("/image/upload/", "/image/upload/e_trim:10:white/") : original;
  } catch { return original; }
}
function FittedImage({ url, alt, className }: { url: string; alt: string; className: string }) {
  const [src, setSrc] = useState(() => displayUrl(url));
  useEffect(() => setSrc(displayUrl(url)), [url]);
  return <img src={src} alt={alt} className={className} style={{ width: "100%", height: "100%", objectFit: "contain" }}
    onError={() => { if (src !== url) setSrc(url); }} />;
}
export default function InspectionImageGallery({ images }: { images: CheckInOutImageResponse[] }) {
  const { t } = useTranslation("booking");
  const [selected, setSelected] = useState<number | null>(null);
  if (!images.length) return null;
  const photo = selected == null ? null : images[selected];
  return <>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-label={t("inspection.gallery.aria")}>
      {images.map((image, index) => <button key={image.id} type="button" aria-label={t("inspection.gallery.viewAria", { index: index + 1 })} onClick={() => setSelected(index)}
        className="overflow-hidden rounded-md border border-ui-border bg-surface-subtle text-left">
        <div className="aspect-[4/3] w-full"><FittedImage url={image.imageUrl} alt={t("inspection.gallery.alt", { index: index + 1 })} className="block h-full w-full" /></div>
        <span className="block bg-surface-card px-3 py-2 text-xs text-text-secondary">{image.photoCategory ? t(`bookingGuide:labels.${image.photoCategory}`) : t("inspection.gallery.caption", { index: index + 1 })}</span>
      </button>)}
    </div>
    <Modal isOpen={!!photo} title={t("inspection.gallery.modalTitle", { current: selected == null ? "" : selected + 1, total: images.length })} onClose={() => setSelected(null)} className="max-w-6xl">
      {photo ? <div className="space-y-3"><div className="h-[65vh] w-full rounded bg-surface-subtle"><FittedImage url={photo.imageUrl} alt={t("inspection.gallery.zoomAlt")} className="block h-full w-full" /></div>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <button type="button" disabled={selected === 0} onClick={() => setSelected(i => Math.max(0, (i ?? 0) - 1))}>{t("inspection.gallery.prev")}</button>
          <a href={photo.imageUrl} target="_blank" rel="noreferrer" className="font-semibold text-brand-700">{t("inspection.gallery.openOriginal")}</a>
          <button type="button" disabled={selected === images.length - 1} onClick={() => setSelected(i => Math.min(images.length - 1, (i ?? 0) + 1))}>{t("inspection.gallery.next")}</button>
        </div></div> : null}
    </Modal>
  </>;
}
