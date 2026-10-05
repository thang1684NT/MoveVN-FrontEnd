import { useEffect, useState } from "react";

/** Track which section id is currently in view (scroll-spy). */
export function useScrollSpyActiveId(ids: string[], enabled: boolean): string {
  const [activeId, setActiveId] = useState("");
  const idsKey = ids.join("|");

  useEffect(() => {
    if (!enabled || !idsKey) return;
    const list = idsKey.split("|");
    setActiveId(list[0]);

    function update() {
      let current = list[0];
      const nearBottom =
        document.documentElement.scrollHeight - window.innerHeight - window.scrollY <= 100;
      for (const id of list) {
        const el = document.getElementById(id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= 300 || nearBottom) current = id;
      }
      setActiveId(current);
    }

    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [enabled, idsKey]);

  return activeId;
}
