import { Car } from "lucide-react";
import { useEffect, useState } from "react";
import { getPublicVehicleImages } from "@/features/vehicles/services/publicVehicleService";
import InspectionAngleIllustration from "./InspectionAngleIllustration";

/** Read-only photo fallback: booking details can omit the image supplied on booking lists. */
export default function HandoverVehicleImage({ vehicleId, image, name, vehicleType }: {
  vehicleId: number; image?: string; name: string; vehicleType?: string | null;
}) {
  const [fallback, setFallback] = useState<string>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (image?.trim()) return;
    let active = true;
    void getPublicVehicleImages(vehicleId).then(images => {
      const photo = images.filter(item => item.imageUrl?.trim()).sort((a, b) =>
        Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder || a.id - b.id)[0];
      if (active) setFallback(photo?.imageUrl);
    }).catch(() => { /* Missing/private vehicles retain the illustration. */ });
    return () => { active = false; };
  }, [vehicleId, image]);
  const source = image?.trim() || fallback;
  return source && !failed ? <img src={source} alt={name} onError={() => setFailed(true)} />
    : vehicleType === "Motorbike" ? <InspectionAngleIllustration category="Left" vehicleType="Motorbike" />
    : <Car size={64} strokeWidth={1.2} aria-hidden="true" />;
}
