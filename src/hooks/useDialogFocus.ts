import { useEffect, useRef } from "react";

const focusableSelector = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';
let activeDialogs = 0;
let previousOverflow = "";

/** A shared keyboard boundary for modal dialogs and navigation drawers. */
export default function useDialogFocus(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const panel = ref.current;
    if (!panel) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (activeDialogs++ === 0) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    const candidates = () => [...panel.querySelectorAll<HTMLElement>(focusableSelector)].filter((item) => item.tabIndex >= 0 && item.getClientRects().length > 0 && getComputedStyle(item).visibility !== "hidden");
    (candidates()[0] ?? panel).focus();
    const onKeyDown = (event: KeyboardEvent) => {
      // An inner dialog owns keyboard focus while it is open.
      if (document.activeElement && !panel.contains(document.activeElement)) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeRef.current();
      }
      if (event.key !== "Tab") return;
      const elements = candidates();
      event.preventDefault();
      if (!elements.length) { panel.focus(); return; }
      // Safari can skip links during native Tab navigation. Traverse the dialog's
      // controls explicitly so focus never falls through to the browser chrome.
      const current = elements.findIndex(element => element === document.activeElement);
      const next = event.shiftKey
        ? (current <= 0 ? elements.length - 1 : current - 1)
        : (current + 1) % elements.length;
      elements[next].focus();
    };
    panel.addEventListener("keydown", onKeyDown);
    return () => {
      panel.removeEventListener("keydown", onKeyDown);
      if (--activeDialogs === 0) document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [open]);
  return ref;
}
