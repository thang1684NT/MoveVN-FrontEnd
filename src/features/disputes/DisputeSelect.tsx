import { useId } from "react";
import FormDropdown from "@/components/common/FormDropdown";

type Option = { value: string; label: string; description?: string };

export default function DisputeSelect({ label, value, options, onChange, disabled = false }: {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="dispute-select">
      <label htmlFor={id} className="block text-xs font-semibold text-text-secondary">
        {label}
      </label>
      <FormDropdown
        id={id}
        aria-label={label}
        value={value}
        options={options.map(option => ({
          value: option.value,
          label: option.label,
          description: option.description,
        }))}
        onChange={onChange}
        disabled={disabled}
        triggerClassName="min-h-9 py-1.5 text-[13px]"
      />
    </div>
  );
}
