import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@/utils/cn";

export type FloatingDropdownOption = { value: string; label: string; disabled?: boolean };

type FloatingDropdownMenuProps = {
  menuId: string;
  open: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  options: FloatingDropdownOption[];
  value: string;
  onSelect: (value: string) => void;
  onClose: () => void;
  searchable?: boolean;
  listbox?: boolean;
  ariaLabel?: string;
  menuClassName?: string;
};

type MenuPosition = { left: number; width: number; maxHeight: number; top?: number; bottom?: number };

const SEARCH_THRESHOLD = 12;
const MAX_RENDERED_OPTIONS = 100;
const MENU_MAX_HEIGHT = 320;
const MENU_MIN_WIDTH = 240;
const VIEWPORT_MARGIN = 8;
const MENU_GAP = 4;

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export default function FloatingDropdownMenu({
  menuId,
  open,
  anchorRef,
  options,
  value,
  onSelect,
  onClose,
  searchable = false,
  listbox = false,
  ariaLabel,
  menuClassName,
}: FloatingDropdownMenuProps) {
  const { t } = useTranslation("common");
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const isMounted = position !== null;

  const showSearch = searchable || options.length > SEARCH_THRESHOLD;
  const normalizedQuery = normalize(query.trim());
  const filtered = normalizedQuery
    ? options.filter((option) => normalize(option.label).includes(normalizedQuery))
    : options;
  const rendered = filtered.slice(0, MAX_RENDERED_OPTIONS);

  useLayoutEffect(() => {
    if (!open) {
      setQuery("");
      setPosition(null);
      return;
    }
    const update = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const width = Math.min(Math.max(rect.width, MENU_MIN_WIDTH), window.innerWidth - VIEWPORT_MARGIN * 2);
      const left = Math.min(Math.max(rect.left, VIEWPORT_MARGIN), Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN));
      const spaceBelow = window.innerHeight - rect.bottom - VIEWPORT_MARGIN;
      const spaceAbove = rect.top - VIEWPORT_MARGIN;
      const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
      const maxHeight = Math.min(MENU_MAX_HEIGHT, Math.max(140, openUp ? spaceAbove : spaceBelow));
      const next: MenuPosition = openUp
        ? { left, width, maxHeight, bottom: window.innerHeight - rect.top + MENU_GAP }
        : { left, width, maxHeight, top: rect.bottom + MENU_GAP };
      setPosition((prev) => (prev && prev.left === next.left && prev.width === next.width && prev.maxHeight === next.maxHeight && prev.top === next.top && prev.bottom === next.bottom ? prev : next));
    };
    const onScroll = (event: Event) => {
      if (menuRef.current && event.target instanceof Node && menuRef.current.contains(event.target)) return;
      update();
    };
    update();
    window.addEventListener("resize", update);
    document.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("resize", update);
      document.removeEventListener("scroll", onScroll, true);
    };
  }, [open, anchorRef]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (anchorRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      onClose();
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open, anchorRef, onClose]);

  useLayoutEffect(() => {
    if (!open || !isMounted) return;
    const selected = menuRef.current?.querySelector<HTMLButtonElement>('[data-dropdown-option][data-selected="true"]');
    const first = menuRef.current?.querySelector<HTMLButtonElement>("[data-dropdown-option]:not(:disabled)");
    (searchRef.current ?? selected ?? first)?.focus({ preventScroll: true });
    selected?.scrollIntoView({ block: "nearest" });
  }, [open, isMounted]);

  if (!open || !position) return null;

  const focusAnchor = () => anchorRef.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });

  const select = (next: string) => {
    onSelect(next);
    focusAnchor();
  };

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      focusAnchor();
      return;
    }
    if (event.key === "Tab") {
      onClose();
      focusAnchor();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const choices = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("[data-dropdown-option]:not(:disabled)"));
    if (choices.length === 0) return;
    event.preventDefault();
    const index = choices.indexOf(document.activeElement as HTMLButtonElement);
    const nextIndex = index === -1
      ? (event.key === "ArrowDown" ? 0 : choices.length - 1)
      : (index + (event.key === "ArrowDown" ? 1 : -1) + choices.length) % choices.length;
    choices[nextIndex]?.focus({ preventScroll: true });
    choices[nextIndex]?.scrollIntoView({ block: "nearest" });
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      event.stopPropagation();
      menuRef.current?.querySelector<HTMLButtonElement>("[data-dropdown-option]:not(:disabled)")?.focus({ preventScroll: true });
    } else if (event.key === "Enter" && rendered.length === 1 && !rendered[0].disabled) {
      event.preventDefault();
      select(rendered[0].value);
    }
  };

  return createPortal(
    <div
      ref={menuRef}
      id={menuId}
      role={listbox ? "listbox" : undefined}
      aria-label={listbox ? ariaLabel : undefined}
      onKeyDown={handleMenuKeyDown}
      style={{
        position: "fixed",
        left: position.left,
        width: position.width,
        maxHeight: position.maxHeight,
        ...(position.top != null ? { top: position.top } : { bottom: position.bottom }),
      }}
      className={cn("z-[130] flex flex-col overflow-hidden rounded-md border border-ui-border bg-surface-card shadow-xl shadow-slate-950/10", menuClassName)}
    >
      {showSearch && (
        <div className="shrink-0 border-b border-ui-border p-1.5">
          <input
            ref={searchRef}
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder={t("dropdownSearch")}
            aria-label={t("dropdownSearch")}
            className="h-8 w-full rounded-md border border-ui-border bg-surface-base px-2 text-sm text-text-primary outline-none focus:border-primary"
          />
        </div>
      )}
      <div className="dropdown-scrollbar min-h-0 flex-1 overflow-auto py-1">
        {rendered.map((option) => (
          <button
            key={option.value}
            type="button"
            role={listbox ? "option" : undefined}
            aria-selected={listbox ? option.value === value : undefined}
            data-dropdown-option=""
            data-selected={option.value === value}
            disabled={option.disabled}
            onClick={() => { if (option.disabled) return; select(option.value); }}
            className={cn(
              "flex w-full items-center px-3 py-1.5 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:text-text-muted",
              option.value === value ? "bg-brand-100 font-medium text-brand-700" : "text-text-secondary hover:bg-brand-50 hover:text-brand-700",
            )}
          >
            {option.label}
          </button>
        ))}
        {rendered.length === 0 && <p className="px-3 py-2 text-sm text-text-muted">{t("dropdownNoResults")}</p>}
      </div>
      {filtered.length > MAX_RENDERED_OPTIONS && (
        <p className="shrink-0 border-t border-ui-border px-3 py-1.5 text-xs text-text-muted">
          {t("dropdownMoreResults", { count: filtered.length - MAX_RENDERED_OPTIONS })}
        </p>
      )}
    </div>,
    document.body,
  );
}
