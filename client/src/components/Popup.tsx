/**
 * A small message in the corner. It never covers the page or takes focus, and
 * once closed it stays closed on this device.
 */
import { useEffect, useState } from "react";
import { Link } from "wouter";
import { X } from "lucide-react";
import { Button } from "@/shared/ui/button";

type Props = { id: string; title: string; body: string; action: string; href: string; delay?: number };

const KEY = "hexacv.popup.";
const closed = (id: string) => {
  try {
    return localStorage.getItem(KEY + id) !== null;
  } catch {
    return false;
  }
};

export default function Popup({ id, title, body, action, href, delay = 6000 }: Props) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(false);
    if (closed(id)) return;
    const timer = setTimeout(() => setOpen(true), delay);
    return () => clearTimeout(timer);
  }, [id, delay]);

  const close = () => {
    setOpen(false);
    try {
      localStorage.setItem(KEY + id, "closed");
    } catch {
      // Without storage it simply shows again next time.
    }
  };

  if (!open) return null;
  return (
    <aside
      aria-label={title}
      onKeyDown={e => e.key === "Escape" && close()}
      className="rise-in fixed inset-x-3 bottom-20 z-40 rounded-2xl border border-border bg-popover p-5 text-popover-foreground shadow-[var(--shadow-float)] sm:left-auto sm:right-5 sm:w-96 md:bottom-5"
    >
      <button type="button" onClick={close} aria-label="Close message" className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground hover:bg-muted">
        <X className="h-4 w-4" aria-hidden />
      </button>
      <p className="pr-10 font-display text-lg font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{body}</p>
      <div className="mt-4 flex gap-2">
        <Button asChild className="h-11 flex-1">
          <Link href={href} onClick={close}>{action}</Link>
        </Button>
        <Button variant="outline" className="h-11" onClick={close}>Not now</Button>
      </div>
    </aside>
  );
}
