import { SiteBrand } from "@/shared/layout/SiteHeader";

/** Logo-only bar for auth pages — no nav links, no auth CTAs. */
export default function MinimalHeader() {
  return (
    <header className="sticky top-0 left-0 right-0 z-50 border-b border-border bg-background/92 backdrop-blur-md">
      {/* Same side padding as the panel below, so the logo lines up with its text. */}
      <div className="flex h-16 items-center px-4 sm:px-6 lg:px-12 xl:px-20">
        <SiteBrand />
      </div>
    </header>
  );
}
