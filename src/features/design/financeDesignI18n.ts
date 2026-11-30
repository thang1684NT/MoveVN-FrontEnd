import { createInstance } from "i18next";
import applicationI18n from "@/i18n";

// Keep this Vietnamese review page independent of the application's saved language.
const designerI18n = createInstance();
void designerI18n.init({
  lng: "vi", fallbackLng: "vi", defaultNS: "common", initAsync: false,
  resources: { vi: Object.fromEntries(["common", "operations", "reporting", "finance"].map(namespace => [namespace, applicationI18n.getResourceBundle("vi", namespace)])) },
  interpolation: { escapeValue: false },
});
export default designerI18n;
