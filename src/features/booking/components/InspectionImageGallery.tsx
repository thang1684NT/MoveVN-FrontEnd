import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Modal from "@/components/common/Modal";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import type { CheckInOutImageResponse } from "../types";

function FittedImage({ url, alt, className }: { url: string; alt: string; className: string }) {
  return <img src={url} alt={alt} className={className} style={{ width: "100%", height: "100%", objectFit: "contain" }} />;
}
export default function InspectionImageGallery({ images }: { images: CheckInOutImageResponse[] }) {
  const { t } = useTranslation("booking");
  const [selected, setSelected] = useState<number | null>(null);
  const [preview, setPreview] = useState(false);
  const zoomButton = useRef<HTMLButtonElement>(null);
  if (!images.length) return null;
  const photo = selected == null ? null : images[selected];
  const label = (image: CheckInOutImageResponse, index: number) => image.photoCategory
    ? t(`bookingGuide:labels.${image.photoCategory}`, { defaultValue: t("inspection.gallery.alt", { index: index + 1 }) })
    : t("inspection.gallery.alt", { index: index + 1 });
  const photoLabel = photo ? label(photo, selected!) : "";
  const modalTitle = t("inspection.gallery.modalTitle", { current: selected == null ? "" : selected + 1, total: images.length });
  function selectPhoto(index: number) {
    setSelected(index);
    // Keep keyboard focus in the dialog when the navigation button becomes disabled.
    zoomButton.current?.focus();
  }
  return <>
    <div className="handover-report-gallery grid grid-cols-1 gap-3 sm:grid-cols-2" aria-label={t("inspection.gallery.aria")}>
      {images.map((image, index) => <button key={image.id} type="button" aria-label={t("inspection.gallery.viewAria", { index: index + 1 })} onClick={() => setSelected(index)}
        className="overflow-hidden rounded-md border border-ui-border bg-surface-subtle text-left">
        <div className="aspect-[4/3] w-full"><FittedImage url={image.imageUrl} alt={t("inspection.gallery.alt", { index: index + 1 })} className="block h-full w-full" /></div>
        <span className="block bg-surface-card px-3 py-2 text-xs text-text-secondary">{image.photoCategory ? t(`bookingGuide:labels.${image.photoCategory}`) : t("inspection.gallery.caption", { index: index + 1 })}</span>
      </button>)}
    </div>
    <Modal isOpen={!!photo} title={photo?.photoCategory ? `${modalTitle} · ${photoLabel}` : modalTitle} onClose={() => { setPreview(false); setSelected(null); }} className="max-w-[720px]">
      {photo ? <div className="space-y-3">
        <button ref={zoomButton} type="button" aria-label={t("inspection.gallery.zoomAria", { angle: photoLabel })} onClick={() => setPreview(true)}
          className="block h-[min(52dvh,420px)] w-full cursor-zoom-in rounded bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500">
          <FittedImage url={photo.imageUrl} alt={photoLabel} className="block h-full w-full" />
        </button>
        <p className="text-center text-xs text-text-secondary">{t("inspection.gallery.zoomHint")}</p>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <button type="button" disabled={selected === 0} onClick={() => selectPhoto(Math.max(0, (selected ?? 0) - 1))}>{t("inspection.gallery.prev")}</button>
          <button type="button" disabled={selected === images.length - 1} onClick={() => selectPhoto(Math.min(images.length - 1, (selected ?? 0) + 1))}>{t("inspection.gallery.next")}</button>
        </div></div> : null}
    </Modal>
    {preview && photo ? <ImagePreviewModal images={images.map((image, index) => ({ url: image.imageUrl, label: label(image, index) }))} index={selected!} onIndexChange={setSelected} onClose={() => setPreview(false)} /> : null}
  </>;
}
