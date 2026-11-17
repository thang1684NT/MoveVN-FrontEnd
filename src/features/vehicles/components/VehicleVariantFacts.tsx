import { useTranslation } from "react-i18next";
import { getVehicleVariantFacts } from "@/features/vehicles/variantSpecifications";

type Props = {
  vehicle: Parameters<typeof getVehicleVariantFacts>[0];
  publicView?: boolean;
};

/** Renders grid cells directly so specification fields follow the surrounding layout. */
export default function VehicleVariantFacts({ vehicle, publicView = false }: Props) {
  useTranslation();
  return getVehicleVariantFacts(vehicle).map((fact) => (
    <div key={fact.key} className="min-w-0">
      <span className={publicView
        ? "block text-xs font-semibold text-[color:var(--color-primary-hover)] dark:text-brand-300"
        : "block text-xs font-medium text-text-muted"}>
        {fact.label}
      </span>
      <p className="mt-1 break-words font-medium text-text-primary dark:text-text-secondary">{fact.value}</p>
    </div>
  ));
}
