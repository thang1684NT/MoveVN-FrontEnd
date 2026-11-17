import { createContext, useCallback, useContext, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { formatRentalDate } from "./rentalTime";
import { assistantText, normalizeAssistantLocale } from "./assistantText";

import type { AssistantLocale } from "./assistantTypes";
export type { AssistantLocale } from "./assistantTypes";
const LocaleContext = createContext<AssistantLocale | undefined>(undefined);

export function AssistantLocaleProvider({ locale, children }: { locale?: AssistantLocale; children: ReactNode }) {
  const inherited = useContext(LocaleContext);
  const { i18n: instance } = useTranslation("assistant");
  return <LocaleContext.Provider value={locale ?? inherited ?? normalizeAssistantLocale(instance.language)}>{children}</LocaleContext.Provider>;
}

// The hook shares this context with the provider; keeping them together avoids a second store.
// eslint-disable-next-line react-refresh/only-export-components
export function useAssistantText(override?: AssistantLocale) {
  const inherited = useContext(LocaleContext);
  const { i18n: instance } = useTranslation("assistant");
  const locale = override ?? inherited ?? normalizeAssistantLocale(instance.language);
  const text = useCallback((message: string, values?: Record<string, string | number>) => assistantText(message, locale, values), [locale]);
  const money = useCallback((value: number) => new Intl.NumberFormat(locale === "en" ? "en-GB" : "vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(value), [locale]);
  const date = useCallback((value: string, dateOnly = false) => formatRentalDate(value, locale, dateOnly), [locale]);
  return { text, locale, money, date };
}
