import { useId, type InputHTMLAttributes } from "react";
import { cn } from "@/utils/cn";

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
};

export default function Input({ className = "", label, id, ...props }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? props.name ?? generatedId;

  return (
    <label className="grid gap-1.5 text-sm font-semibold text-text-primary" htmlFor={inputId}>
      {label ? <span>{label}</span> : null}
      <input
        id={inputId}
        className={cn(
          "ui-control min-h-11 px-3 py-2 text-sm leading-normal outline-none",
          "placeholder:text-text-muted focus:border-brand-500 focus:ring-4 focus:ring-brand-100 disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-text-muted",
          className,
        )}
        {...props}
      />
    </label>
  );
}
