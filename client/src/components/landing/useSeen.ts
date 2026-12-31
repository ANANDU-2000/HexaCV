import { useEffect, useRef, useState } from "react";

/** True from the first time half of the element is on screen. */
export function useSeen<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) return setSeen(true);
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setSeen(true);
        watcher.disconnect();
      },
      { threshold: 0.4 }
    );
    watcher.observe(el);
    return () => watcher.disconnect();
  }, []);
  return { ref, seen };
}
