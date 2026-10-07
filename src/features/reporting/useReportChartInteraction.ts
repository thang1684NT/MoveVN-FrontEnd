import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";

export default function useReportChartInteraction({ count, width, left, right, top, bottom, resetKey }: { count: number; width: number; left: number; right: number; top: number; bottom: number; resetKey: unknown }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const touchPoint = useRef<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const active = hovered ?? focused;

  useEffect(() => { setHovered(null); setFocused(null); }, [resetKey]);

  function pointAt(event: Pick<PointerEvent<SVGSVGElement>, "currentTarget" | "clientX" | "clientY">) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!count || !rect.width || !rect.height) return null;
    const x = (event.clientX - rect.left) / rect.width * width;
    const y = (event.clientY - rect.top) / rect.height * event.currentTarget.viewBox.baseVal.height;
    if (x < left - 8 || x > right + 8 || y < top - 8 || y > bottom + 8) return null;
    return count === 1 ? 0 : Math.max(0, Math.min(count - 1, Math.round((x - left) / (right - left) * (count - 1))));
  }

  function focusPoint(index: number) {
    svgRef.current?.querySelector<SVGGElement>(`[data-report-point="${index}"]`)?.focus();
    setFocused(index);
    setHovered(null);
  }

  function onPointKeyDown(event: KeyboardEvent<SVGGElement>, index: number) {
    const next = event.key === "Home" ? 0 : event.key === "End" ? count - 1 : event.key === "ArrowLeft" ? Math.max(0, index - 1) : event.key === "ArrowRight" ? Math.min(count - 1, index + 1) : null;
    if (next !== null) { event.preventDefault(); focusPoint(next); }
    else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); focusPoint(index); }
    else if (event.key === "Escape") { event.preventDefault(); setHovered(null); setFocused(null); }
  }

  return {
    active,
    svgProps: {
      ref: svgRef,
      onPointerMove: (event: PointerEvent<SVGSVGElement>) => { if (event.pointerType !== "touch") setHovered(pointAt(event)); },
      onPointerLeave: () => setHovered(null),
      onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
        touchPoint.current = event.pointerType === "touch" ? pointAt(event) : null;
        if (touchPoint.current !== null) { event.preventDefault(); focusPoint(touchPoint.current); }
      },
      onPointerCancel: () => { touchPoint.current = null; setHovered(null); setFocused(null); },
      onClick: (event: MouseEvent<SVGSVGElement>) => {
        // Browsers can snap a touch-generated click to a nearby SVG point.
        // Keep the period selected from the original touch position.
        if (touchPoint.current !== null) { focusPoint(touchPoint.current); touchPoint.current = null; }
        else if (event.detail > 0) { const index = pointAt(event); if (index !== null) focusPoint(index); }
      },
    },
    pointProps: (index: number) => ({
      "data-report-point": index,
      tabIndex: index === (active ?? 0) ? 0 : -1,
      role: "button" as const,
      onFocus: () => setFocused(index),
      onBlur: () => setFocused(null),
      onClick: () => focusPoint(index),
      onKeyDown: (event: KeyboardEvent<SVGGElement>) => onPointKeyDown(event, index),
    }),
  };
}
