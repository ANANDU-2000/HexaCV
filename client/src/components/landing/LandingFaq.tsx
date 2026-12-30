import { Plus } from "lucide-react";
import type { Faq } from "@/lib/marketing";

/** Plain <details>, so every answer is in the page for readers and search engines. */
export default function LandingFaq({ items }: { items: Faq[] }) {
  return (
    <div className="divide-y divide-border border-y border-border">
      {items.map(item => (
        <details key={item.q} className="faq-item group">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-6 py-4 text-lg font-medium tracking-tight text-foreground [&::-webkit-details-marker]:hidden">
            {item.q}
            <Plus className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-45" aria-hidden />
          </summary>
          <p className="max-w-[65ch] pb-5 text-base leading-relaxed text-muted-foreground">{item.a}</p>
        </details>
      ))}
    </div>
  );
}
