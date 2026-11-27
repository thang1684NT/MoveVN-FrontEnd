import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { findVietnamBank, normalizeBankSearch, VIETNAM_BANKS } from "@/features/owner/data/banks";
import type { BankInfo } from "@/features/owner/data/banks";
import BankLogo from "./BankLogo";

interface BankSelectProps {
  id: string;
  name: string;
  bin?: string;
  disabled?: boolean;
  onChange: (bank: BankInfo) => void;
}

export default function BankSelect({ id, name, bin, disabled = false, onChange }: BankSelectProps) {
  const { t } = useTranslation("accountWallet");
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeBin, setActiveBin] = useState<string | null>(null);
  const selected = findVietnamBank(bin, name);
  const search = normalizeBankSearch(query);
  const banks = VIETNAM_BANKS.filter((bank) => [bank.name, bank.shortName, bank.code, bank.bin]
    .some((value) => normalizeBankSearch(value).includes(search)));
  const activeBank = banks.find((bank) => bank.bin === activeBin);
  const expanded = open && !disabled;

  useEffect(() => {
    if (!expanded) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [expanded]);

  useEffect(() => {
    if (expanded && activeBin) {
      document.getElementById(`${listId}-${activeBin}`)?.scrollIntoView({ block: "nearest" });
    }
  }, [expanded, activeBin, listId]);

  function openList() {
    setQuery("");
    setActiveBin(selected?.bin ?? VIETNAM_BANKS[0]?.bin ?? null);
    setOpen(true);
  }

  function selectBank(bank: BankInfo) {
    onChange(bank);
    setOpen(false);
    setQuery("");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!expanded) {
        openList();
        return;
      }
      const index = banks.findIndex((bank) => bank.bin === activeBin);
      const next = index < 0 ? (event.key === "ArrowDown" ? 0 : banks.length - 1)
        : (index + (event.key === "ArrowDown" ? 1 : -1) + banks.length) % banks.length;
      setActiveBin(banks[next]?.bin ?? null);
    } else if (event.key === "Enter" && expanded) {
      event.preventDefault();
      if (activeBank) selectBank(activeBank);
    } else if (event.key === "Escape" && expanded) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  }

  return (
    <div
      ref={rootRef}
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <div className={`flex items-center gap-3 rounded-xl border border-ui-border bg-surface-base px-3 py-2 transition focus-within:border-brand-500 focus-within:ring-1 focus-within:ring-brand-500 dark:bg-surface-elevated ${disabled ? "opacity-60" : ""}`}>
        <BankLogo bin={bin} name={name} className="h-9 w-14" />
        <input
          ref={inputRef}
          id={id}
          role="combobox"
          aria-autocomplete="list"
          aria-haspopup="listbox"
          aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          aria-activedescendant={expanded && activeBank ? `${listId}-${activeBank.bin}` : undefined}
          autoComplete="off"
          disabled={disabled}
          value={expanded ? query : selected?.shortName ?? name}
          placeholder={expanded ? t("bankModal.searchBank") : t("bankModal.selectBank")}
          onFocus={openList}
          onClick={() => { if (!expanded) openList(); }}
          onChange={(event) => {
            const nextQuery = event.target.value;
            setQuery(nextQuery);
            setOpen(true);
            const normalized = normalizeBankSearch(nextQuery);
            setActiveBin(VIETNAM_BANKS.find((bank) => [bank.name, bank.shortName, bank.code, bank.bin]
              .some((value) => normalizeBankSearch(value).includes(normalized)))?.bin ?? null);
          }}
          onKeyDown={handleKeyDown}
          className="!min-h-0 min-w-0 flex-1 !bg-transparent py-1 text-sm text-text-primary !outline-none placeholder:text-text-muted disabled:cursor-not-allowed dark:text-white"
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label={t("bankModal.selectBank")}
          aria-controls={expanded ? listId : undefined}
          aria-expanded={expanded}
          disabled={disabled}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            if (expanded) setOpen(false);
            else { inputRef.current?.focus(); openList(); }
          }}
          className="rounded-md p-1 text-text-muted disabled:cursor-not-allowed"
        >
          <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
        </button>
      </div>
      {!expanded && name && !selected && (
        <p role="status" className="mt-1.5 text-xs text-text-muted">{t("bankModal.unknownBank")}</p>
      )}
      {expanded && (
        <div className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-xl border border-ui-border bg-surface-card shadow-xl">
          <div className="flex items-center gap-2 border-b border-ui-border px-3 py-2 text-xs text-text-muted">
            <Search aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            {t("bankModal.searchBank")}
          </div>
          <ul id={listId} role="listbox" aria-label={t("bankModal.bankName")} className="max-h-64 overflow-y-auto overscroll-contain p-1">
            {banks.map((bank) => (
              <li
                key={bank.bin}
                id={`${listId}-${bank.bin}`}
                role="option"
                aria-selected={selected?.bin === bank.bin}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActiveBin(bank.bin)}
                onClick={() => selectBank(bank)}
                className={`flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-text-primary ${activeBin === bank.bin ? "bg-brand-50 dark:bg-brand-900/30" : "hover:bg-surface-base"}`}
              >
                <BankLogo bin={bank.bin} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{bank.shortName}</span>
                  <span className="mt-0.5 block text-xs leading-4 text-text-muted">{bank.name}</span>
                </span>
                {selected?.bin === bank.bin && <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-brand-600" />}
              </li>
            ))}
          </ul>
          {banks.length === 0 && <p role="status" className="px-4 py-6 text-center text-sm text-text-muted">{t("bankModal.noBanks")}</p>}
        </div>
      )}
    </div>
  );
}
