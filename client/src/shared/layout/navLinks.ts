import { SEO_PAGES } from "@/lib/marketing";

/** The public bar. Resources is a menu beside these. */
export const NAV_LINKS = [
  { label: "Product", href: "/#product" },
  { label: "Features", href: "/#features" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Pricing", href: "/pricing" },
];

/** The Resources menu, the phone menu and the footer directory. */
export const RESOURCES = [
  { label: "Browse jobs", href: "/jobs" },
  { label: "Hiring snapshot", href: "/market" },
  { label: "Questions & answers", href: "/#faq" },
  ...SEO_PAGES.map(page => ({ label: page.name, href: page.path })),
];
