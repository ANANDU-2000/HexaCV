import { SEO_PAGES } from "@/lib/marketing";

/** Sections of the home page, plus the pricing page. */
export const NAV_LINKS = [
  { label: "Product", href: "/#product" },
  { label: "Features", href: "/#features" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Pricing", href: "/pricing" },
];

export const RESOURCES = [
  { label: "Hiring snapshot", href: "/market" },
  { label: "Questions and answers", href: "/#faq" },
  ...SEO_PAGES.map(page => ({ label: page.name, href: page.path })),
];
