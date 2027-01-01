import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * The HexaCV mark: a hexagon opened by an H whose crossbar climbs out of the shape.
 * Same geometry as client/public/brand/hexacv-mark.svg. It takes the text colour.
 * `live` sends a yellow streak up the crossbar and out, now and then.
 */
export function BrandMark({ className, live }: { className?: string; live?: boolean }) {
  const id = useId();
  return (
    <svg viewBox="0 0 48 48" className={cn("size-7 shrink-0 text-primary", className)} aria-hidden focusable="false">
      <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="48">
        <path fill="#fff" d="M0 0h48v48H0z" />
        <g fill="none" stroke="#000" strokeWidth="5.2">
          <path className="hx-cut" pathLength={1} d="M16 34V14" />
          <path className="hx-cut" pathLength={1} d="M32 34V14" style={{ "--delay": "90ms" } as React.CSSProperties} />
          <path className="hx-cut" pathLength={1} d="M16 27.5 48 17.5" style={{ "--delay": "200ms" } as React.CSSProperties} />
        </g>
      </mask>
      <path
        d="M24 43.5 7.1 33.75v-19.5L24 4.5l16.9 9.75v19.5z"
        strokeWidth="5"
        strokeLinejoin="round"
        fill="currentColor"
        stroke="currentColor"
        mask={`url(#${id})`}
      />
      {live && <path className="hx-send" pathLength={1} d="M16 27.5 48 17.5" fill="none" strokeWidth="5.2" />}
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 142 40" className={cn("hx-word h-[17px] w-auto shrink-0 text-foreground", className)} role="img" aria-label="HexaCV" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="4.6">
        <path d="M2.3 6v28M20.3 6v28M2.3 20h18" />
        <path d="M28.6 24h15.1a7.7 7.7 0 1 0-2.26 5.44" />
        <circle cx="76.5" cy="24" r="7.7" />
        <path d="M84.2 14v20M112.77 11.73a11.7 11.7 0 1 0 0 16.54" />
      </g>
      <g fill="currentColor">
        <path d="M48 14h5.3L64 34h-5.3z" />
        <path d="M64 14h-5.3L48 34h5.3z" />
        <path d="M115.5 6h5.2l8 21.6 8-21.6h5.2l-10.7 28h-5z" />
      </g>
    </svg>
  );
}

/** Mark and name together. `site` is the public pages' larger one: it draws itself once, then stays alive. */
export default function Brand({ site, className }: { site?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", site && "hx-mark-intro gap-2.5", className)}>
      <BrandMark live={site} className={site ? "size-9 text-[color:var(--mark,var(--primary))] lg:size-10" : undefined} />
      <Wordmark className={site ? "h-5 text-current lg:h-[22px]" : undefined} />
    </span>
  );
}
