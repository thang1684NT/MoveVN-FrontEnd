import { ChevronDown, ListFilter } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import FloatingDropdownMenu from "@/components/common/FloatingDropdownMenu";
import { notificationCategories, type NotificationCategory } from "./types";

export default function NotificationCategoryDropdown({ value, disabled, onChange }: {
  value: NotificationCategory | "";
  disabled: boolean;
  onChange: (value: NotificationCategory | "") => void;
}) {
  const { t } = useTranslation("common");
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const options = [
    { value: "", label: t("notifications.categoryAll") },
    ...notificationCategories.map((category) => ({ value: category, label: t(`notifications.categories.${category}`) })),
  ];
  const label = t("notifications.categoryLabel");
  const current = options.find((option) => option.value === value) ?? options[0];
  const isOpen = open && !disabled;

  return <div className="notifications-inbox-category" onKeyDown={(event) => {
    // Portal events bubble through this picker; keep Escape from reaching other page widgets.
    if (isOpen && event.key === "Escape") event.stopPropagation();
  }}>
    <label htmlFor={`${id}-trigger`}><ListFilter size={16} aria-hidden="true" />{label}</label>
    <div className="notification-category-anchor" ref={anchorRef}>
      <button
        id={`${id}-trigger`}
        type="button"
        className="notification-category-trigger"
        aria-label={`${label}: ${current.label}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? `${id}-listbox` : undefined}
        disabled={disabled}
        data-open={isOpen}
        onClick={() => setOpen((previous) => !previous)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span>{current.label}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <FloatingDropdownMenu
        menuId={`${id}-listbox`}
        open={isOpen}
        anchorRef={anchorRef}
        options={options}
        value={value}
        listbox
        ariaLabel={label}
        menuClassName="notification-category-menu"
        onSelect={(next) => {
          if (next !== value) onChange(next as NotificationCategory | "");
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </div>
  </div>;
}
