import type { HTMLAttributes } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/utils/cn";
import ScooterIllustration from "./ScooterIllustration";

export type ScooterLoadingProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
  size?: "sm" | "md" | "lg";
  label?: string;
  showLabel?: boolean;
};

/** Shared loading illustration. Mount only while the associated content is loading. */
export default function ScooterLoading({
  size = "lg",
  label,
  showLabel = true,
  className,
  ...props
}: ScooterLoadingProps) {
  const { t } = useTranslation("common");
  const loadingLabel = label ?? t("journeyLoading");

  return (
    <div
      {...props}
      className={cn("scooter-loading-art scooter-loading", `scooter-loading--${size}`, className)}
      role="status"
      aria-live="polite"
      aria-label={loadingLabel}
    >
      <ScooterIllustration className="scooter-loading__scene" />
      {showLabel && <p className="scooter-loading__label" aria-hidden="true">{loadingLabel}</p>}
    </div>
  );
}
