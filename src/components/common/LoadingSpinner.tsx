import type { HTMLAttributes } from "react";
import ScooterIllustration from "./ScooterIllustration";
import { cn } from "@/utils/cn";

type LoadingSpinnerProps = HTMLAttributes<HTMLSpanElement> & {
  variant?: "inline" | "section";
};

export default function LoadingSpinner({ variant = "section", className, ...props }: LoadingSpinnerProps) {
  return (
    <span
      aria-hidden="true"
      className={cn("scooter-loading-art loading-spinner", `loading-spinner--${variant}`, className)}
      {...props}
    >
      <ScooterIllustration />
    </span>
  );
}
