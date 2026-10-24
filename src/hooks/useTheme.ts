import { useSyncExternalStore } from "react";

const eventName = "movevn:theme";
const readTheme = () => localStorage.getItem("theme") === "dark";
const subscribe = (onChange: () => void) => {
  const sync = () => { applyTheme(readTheme()); onChange(); };
  window.addEventListener(eventName, sync);
  window.addEventListener("storage", sync);
  return () => {
    window.removeEventListener(eventName, sync);
    window.removeEventListener("storage", sync);
  };
};

function applyTheme(dark: boolean) {
  document.documentElement.classList.toggle("dark", dark);
}

// Theme belongs to the document so portals and route transitions share it.
applyTheme(readTheme());

export default function useTheme() {
  const darkMode = useSyncExternalStore(subscribe, readTheme);
  const setDarkMode = (value: boolean | ((current: boolean) => boolean)) => {
    const next = typeof value === "function" ? value(readTheme()) : value;
    localStorage.setItem("theme", next ? "dark" : "light");
    applyTheme(next);
    window.dispatchEvent(new Event(eventName));
  };
  return [darkMode, setDarkMode] as const;
}
