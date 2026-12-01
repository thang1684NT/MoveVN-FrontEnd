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
      className={cn("loading-spinner", variant === "section" && "scooter-loading-art", `loading-spinner--${variant}`, className)}
      {...props}
    >
      {variant === "section" && <ScooterIllustration />}
    </span>
  );
}
