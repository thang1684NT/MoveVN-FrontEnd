import { useEffect, useRef, useState } from "react";
import i18n from "@/i18n";
import { stampInspectionPhoto } from "./inspectionPhotoStamp";
import { MAX_INSPECTION_PHOTOS, type PhotoCategory } from "./inspectionGuide";

export type InspectionUploadPhoto = {
  photoCategory?: PhotoCategory;
  id: number;
  name: string;
  url: string;
  prepared?: Awaited<ReturnType<typeof stampInspectionPhoto>>;
  error?: string;
};

export function useInspectionPhotoUploads(bookingCode: string, type: "CheckIn" | "CheckOut") {
  const [photos, setPhotos] = useState<InspectionUploadPhoto[]>([]);
  const photoItems = useRef<InspectionUploadPhoto[]>([]);
  function update(items: InspectionUploadPhoto[]) { photoItems.current = items; setPhotos(items); }
  const generation = useRef(0), nextId = useRef(0);
  const urls = useRef(new Set<string>());
  const alive = useRef(true);

  function clear() {
    generation.current++;
    urls.current.forEach(url => URL.revokeObjectURL(url));
    urls.current.clear();
    update([]);
  }

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      generation.current++;
      urls.current.forEach(url => URL.revokeObjectURL(url));
      urls.current.clear();
    };
  }, []);

  function remove(id: number) {
    update(photoItems.current.filter(photo => photo.id !== id));
    // URLs are retained until clear/unmount so an in-flight decode can finish.
  }

  useEffect(() => { clear(); }, [bookingCode, type]);

  async function select(files: File[], photoCategory: PhotoCategory = "Other", replaceId?: number) {
    const current = generation.current;
    const replacing = photoItems.current.some(photo => photo.id === replaceId);
    const selected = files.slice(0, replacing ? 1 : Math.max(0, MAX_INSPECTION_PHOTOS - photoItems.current.length)).map(file => {
      const url = URL.createObjectURL(file);
      urls.current.add(url);
      return { id: ++nextId.current, name: file.name, url, photoCategory };
    });
    if (!selected.length) return;
    update(replacing ? photoItems.current.map(photo => photo.id === replaceId ? selected[0]! : photo) : [...photoItems.current, ...selected]);
    await Promise.all(selected.map(async (photo, index) => {
      try {
        const prepared = await stampInspectionPhoto(files[index]!, bookingCode, type);
        if (!alive.current || generation.current !== current) return;
        const url = URL.createObjectURL(prepared.file);
        urls.current.add(url);
        update(photoItems.current.map(item => item.id === photo.id ? { ...item, url, prepared } : item));
      } catch (error) {
        if (!alive.current || generation.current !== current) return;
        update(photoItems.current.map(item => item.id === photo.id ? { ...item, error: error instanceof Error ? error.message : i18n.t("booking:errors.imageProcess") } : item));
      }
    }));
  }

  const prepared = photos.flatMap(photo => photo.prepared ? [{ ...photo.prepared, photoCategory: photo.photoCategory ?? "Other" }] : []);
  return { photos, prepared, files: prepared.map(photo => photo.file), preparing: photos.some(photo => !photo.prepared && !photo.error), clear, remove, select };
}
