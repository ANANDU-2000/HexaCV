import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

/**
 * Fades a block in the first time it scrolls into view. Content is visible in the
 * prerendered page; only blocks still below the screen are hidden, after mount.
 */
export default function ScrollReveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.dataset.reveal = "waiting";
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.dataset.reveal = "shown";
        seen.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px" }
    );
    seen.observe(el);
    return () => {
      seen.disconnect();
      delete el.dataset.reveal;
    };
  }, []);
  return (
    <div ref={ref} className={className} style={{ "--delay": `${delay}ms` } as CSSProperties}>
      {children}
    </div>
  );
}
