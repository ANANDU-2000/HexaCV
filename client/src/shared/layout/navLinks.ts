import { SEO_PAGES } from "@/lib/marketing";

/** Clean 4-link top navigation (Apple precision — zero clutter). */
export const NAV_LINKS = [
  { label: "Jobs", href: "/jobs" },
  { label: "Features", href: "/#features" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Pricing", href: "/pricing" },
];

/** Preserved for the spacious footer directory & SEO internal linking. */
export const RESOURCES = [
  { label: "Hiring snapshot", href: "/market" },
  { label: "Questions & answers", href: "/#faq" },
  ...SEO_PAGES.map(page => ({ label: page.name, href: page.path })),
];
