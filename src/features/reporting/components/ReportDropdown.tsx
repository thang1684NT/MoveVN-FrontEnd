import type { ComponentProps } from "react";
import FormDropdown from "@/components/common/FormDropdown";
import { cn } from "@/utils/cn";

export function ReportDropdown({ triggerClassName, menuClassName, ...props }: ComponentProps<typeof FormDropdown>) {
  return <FormDropdown {...props} triggerClassName={cn("!text-[14px]", triggerClassName)} menuClassName={cn("reports-compact report-menu", menuClassName)} />;
}
