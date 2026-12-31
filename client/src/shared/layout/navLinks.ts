import { SEO_PAGES } from "@/lib/marketing";

/** The public bar and the phone menu. */
export const NAV_LINKS = [
  { label: "How it works", href: "/#how-it-works" },
  { label: "Jobs", href: "/jobs" },
  { label: "Pricing", href: "/pricing" },
  { label: "Questions", href: "/#faq" },
];

/** Search pages, linked from the footer only. */
export const GUIDES = SEO_PAGES.map(page => ({ label: page.name, href: page.path }));
