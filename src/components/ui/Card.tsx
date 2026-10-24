import type { HTMLAttributes, ReactNode } from "react";
import { useMemberScope } from "@/components/dashboard/memberContext";
import { cn } from "@/utils/cn";
import { useOperationsScope } from "@/components/operations/operationsContext";

type CardProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
};

export default function Card({ children, className = "", ...props }: CardProps) {
  const operationScope = useOperationsScope();
  const memberScope = useMemberScope();
  const operations = operationScope ?? memberScope;
  return (
    <div className={cn("ui-card border border-ui-border bg-surface-card shadow-sm shadow-slate-950/5 transition-[border-color,box-shadow,background-color] dark:border-ui-border dark:bg-surface-card dark:shadow-dark-card", operations && "ops-card", className)} {...props}>
      {children}
    </div>
  );
}
