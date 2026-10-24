import type { ReactNode } from "react";
import OperationsField from "./OperationsField";
import { cn } from "@/utils/cn";

export default function OperationsFilterField({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return <OperationsField className={cn("ops-filter-field", className)}><label className="ops-filter-label">{label}</label>{children}</OperationsField>;
}
