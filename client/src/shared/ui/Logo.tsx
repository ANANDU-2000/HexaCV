/** Company and job site logos, with the company's first letter wherever there is none. */
import { cn } from "@/lib/utils";
import type { Site } from "@shared/brand";
import { useState } from "react";

/** Dark letters on soft colour, the same in light and dark mode. */
const TINTS = ["bg-[#DDF3E7] text-[#085A3A]", "bg-[#FFE9B8] text-[#6B4700]", "bg-[#D9ECF5] text-[#123B4A]", "bg-[#FBDDD3] text-[#7A2C14]", "bg-[#E6E1F7] text-[#3C2C80]"];
const tintOf = (name: string) => TINTS[Array.from(name).reduce((sum, c) => sum + c.charCodeAt(0), 0) % TINTS.length];

/** Covers the letter once it has loaded. A tiny icon would only look blurred, so it is not used. */
function Picture({ domain, className }: { domain: string; className?: string }) {
  const [state, setState] = useState<"loading" | "shown" | "none">("loading");
  if (state === "none") return null;
  return (
    <img
      src={`/api/logo/${domain}`}
      alt=""
      loading="lazy"
      decoding="async"
      className={cn("absolute inset-0 size-full bg-white object-contain transition-opacity", state === "loading" && "opacity-0", className)}
      onLoad={e => setState(e.currentTarget.naturalWidth < 24 ? "none" : "shown")}
      onError={() => setState("none")}
    />
  );
}

/** `site` adds the job site's own mark in the corner. */
export function CompanyTile({ name, domain, site, className }: { name: string; domain?: string | null; site?: Site | null; className?: string }) {
  return (
    <span aria-hidden className={cn("relative block size-11 shrink-0", className)}>
      <span className={cn("absolute inset-0 grid place-items-center overflow-hidden rounded-xl text-lg font-bold ring-1 ring-black/10", tintOf(name))}>
        {name.trim().charAt(0).toUpperCase() || "?"}
        {domain && <Picture key={domain} domain={domain} className="p-1" />}
      </span>
      {site && <SiteMark site={site} className="absolute -bottom-1 -right-1 ring-2 ring-card" />}
    </span>
  );
}

export function SiteMark({ site, className }: { site: Site; className?: string }) {
  return (
    <span aria-hidden className={cn("relative grid size-5 shrink-0 place-items-center overflow-hidden rounded-md bg-night text-[11px] font-bold text-white", className)}>
      {site.name.charAt(0)}
      <Picture key={site.domain} domain={site.domain} />
    </span>
  );
}
