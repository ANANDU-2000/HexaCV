/**
 * Factual comparison data for /vs/* SEO pages.
 * Publicly listed pricing & features checked 30 December 2026.
 * Never invent features, prices, win rates or outcome claims.
 */
import { DEFAULT_PLANS, rupees } from "@shared/plans";

export type ComparisonRow = {
  feature: string;
  hexacv: string;
  competitor: string;
};

export type ComparisonPageData = {
  slug: string;
  path: string;
  competitorName: string;
  competitorUrl: string;
  title: string;
  description: string;
  heading: string;
  intro: string;
  checkedDate: string;
  rows: ComparisonRow[];
  chooseHexacv: string[];
  chooseCompetitor: string[];
  faq: { q: string; a: string }[];
};

const { free, starter, pro, sprint90 } = DEFAULT_PLANS;

const HEXACV_PRICE_SUMMARY = `Free (${free.creditsPerMonth} cr/mo); one-time passes ${rupees(starter.pricePaise)}/7d to ${rupees(sprint90.pricePaise)}/90d`;

export const COMPARISONS: ComparisonPageData[] = [
  {
    slug: "arya",
    path: "/vs/arya",
    competitorName: "Arya by Mentoria",
    competitorUrl: "https://arya.mentoria.com/",
    title: "HexaCV vs Arya by Mentoria (2026) | Honest Comparison",
    description:
      "Compare HexaCV and Arya by Mentoria on INR pricing, billing model, grounded resume tailoring, recruiter emails, and India job coverage.",
    heading: "HexaCV vs Arya by Mentoria",
    intro:
      "Both HexaCV and Arya focus on Indian job seekers. This comparison sticks to publicly listed pricing and product features checked on 31 December 2026.",
    checkedDate: "31 December 2026",
    rows: [
      { feature: "Pricing & passes", hexacv: HEXACV_PRICE_SUMMARY, competitor: "Free (10 apps); ₹299/7d, ₹849/30d, ₹2,899/90d" },
      { feature: "30-day mid tier", hexacv: `${rupees(pro.pricePaise)} (${pro.sends} email sends + ${pro.credits} AI credits)`, competitor: "₹849 (300 applications listed)" },
      { feature: "90-day sprint", hexacv: `${rupees(sprint90.pricePaise)} (${sprint90.sends} sends + ${sprint90.credits} AI credits)`, competitor: "₹2,899 (1,350 applications listed)" },
      { feature: "Auto-renewal", hexacv: "One-time UPI/card passes; never auto-renews", competitor: "Validity-period plans (check terms before paying)" },
      { feature: "Unused send policy", hexacv: "Counted only when Gmail accepts; unused sends carry over", competitor: "Not publicly stated as carrying over" },
      { feature: "Hallucination / grounding check", hexacv: "Automatic guard strips unsupported skills & metrics before review", competitor: "Not publicly documented as a separate verification guard" },
      { feature: "Recruiter contact sourcing", hexacv: "Verified emails from listings & official hiring pages only (never guessed)", competitor: "Offers recruiter & hiring manager auto-sourcing" },
      { feature: "Automated follow-up emails", hexacv: "Planned manual-confirmed follow-ups; not automatic yet", competitor: "Lists 2–3 automated follow-ups per contact" },
      { feature: "Chrome autofill extension", hexacv: "Planned (not yet released)", competitor: "Available (1-click autofill extension)" },
      { feature: "Portal bot automation", hexacv: "No LinkedIn or Naukri headless clicking bots", competitor: "Multi-portal scanning & autofill extension" },
    ],
    chooseHexacv: [
      "You want strict grounding checks so AI never adds skills or numbers you cannot defend in an interview.",
      "You want lower-priced one-time UPI passes where Auto Apply sends count only after Gmail accepts.",
      "You prefer verified application addresses over guessed recruiter outreach.",
    ],
    chooseCompetitor: [
      "You already need a live Chrome autofill extension for portal forms today.",
      "You want higher advertised application counts and automated multi-step follow-ups right now.",
    ],
    faq: [
      {
        q: "Is HexaCV cheaper than Arya by Mentoria?",
        a: `On listed entry, monthly and 90-day tiers, HexaCV starts lower (${rupees(starter.pricePaise)} vs ₹299 weekly; ${rupees(pro.pricePaise)} vs ₹849 monthly; ${rupees(sprint90.pricePaise)} vs ₹2,899 quarterly). Arya lists higher raw application limits.`,
      },
      {
        q: "Does HexaCV guarantee interviews or jobs?",
        a: "No. Neither HexaCV nor any software tool can promise interviews or employment.",
      },
    ],
  },
  {
    slug: "fastapply",
    path: "/vs/fastapply",
    competitorName: "FastApply",
    competitorUrl: "https://fastapply.co/",
    title: "HexaCV vs FastApply India (2026) | Pricing & Features",
    description:
      "Compare HexaCV and FastApply INR pricing, AI resume tailoring fees, refund terms, portal safety, and Gmail Auto Apply.",
    heading: "HexaCV vs FastApply",
    intro:
      "FastApply offers high-volume browser automation across global and Indian boards. HexaCV focuses on grounded tailoring, verified application routes and one-price INR passes.",
    checkedDate: "30 December 2026",
    rows: [
      { feature: "Pricing (India INR)", hexacv: HEXACV_PRICE_SUMMARY, competitor: "7d trial; ₹599/mo (200), ₹999 (500), ₹1,799 (1k), ₹2,999 (2k)" },
      { feature: "AI resume tailoring", hexacv: "Included inside every pass (with grounding check)", competitor: "Extra paid add-on on top of base plan" },
      { feature: "Billing model", hexacv: "One-time pass; never renews by itself", competitor: "Monthly recurring subscription" },
      { feature: "Refund policy", hexacv: "Full refund within 7 days if no credit is used (see Refund Policy)", competitor: "Listed as non-refundable except where required by law" },
      { feature: "Application channel", hexacv: "Authorized Gmail Auto Apply (verified email jobs) + manual apply", competitor: "Chrome extension Co-Pilot & Auto-Pilot across portals" },
      { feature: "Chrome autofill extension", hexacv: "Planned (not yet released)", competitor: "Available today" },
      { feature: "Send accounting", hexacv: "Charged only when Gmail accepts; unused sends carry over", competitor: "Monthly application quotas" },
    ],
    chooseHexacv: [
      "You want AI resume tailoring included in one flat INR price instead of paying an add-on.",
      "You prefer one-time passes with no recurring subscription to cancel.",
      "You want deterministic grounding checks and verified email routes instead of browser auto-clicking.",
    ],
    chooseCompetitor: [
      "You specifically want an active Chrome extension today for high-volume portal submissions.",
      "You are comfortable with recurring monthly billing and managing tailoring as an add-on.",
    ],
    faq: [
      {
        q: "Does HexaCV charge extra for AI resume tailoring?",
        a: "No. Tailoring is included inside your pass credits and checked against your own CV so unsupported claims are removed.",
      },
      {
        q: "Does FastApply offer a free trial?",
        a: "FastApply publicly lists a 7-day trial (up to 5 jobs/day) with no credit card required. HexaCV offers a free-forever account with search, matching, tracking and monthly AI credits.",
      },
    ],
  },
  {
    slug: "lazyapply",
    path: "/vs/lazyapply",
    competitorName: "LazyApply",
    competitorUrl: "https://lazyapply.com/",
    title: "HexaCV vs LazyApply for India (2026) | Honest Review",
    description:
      "Compare HexaCV and LazyApply on India support, USD vs INR pricing, portal ban risk, grounded CV tailoring, and billing transparency.",
    heading: "HexaCV vs LazyApply",
    intro:
      "LazyApply is built primarily for high-volume Easy Apply automation in Western markets. HexaCV is built India-first with verified routes and strict grounding.",
    checkedDate: "30 December 2026",
    rows: [
      { feature: "Pricing", hexacv: HEXACV_PRICE_SUMMARY, competitor: "No free tier; ~$99/yr (15/d), ~$149/yr (150/d), ~$999/yr (1,500/d)" },
      { feature: "Currency & payment", hexacv: "INR via UPI, cards and net banking (Razorpay)", competitor: "USD annual billing" },
      { feature: "India market fit", hexacv: "India-first (cities, IT parks, LPA, freshers)", competitor: "Primarily US/global; limited Indian portal focus" },
      { feature: "Free tier", hexacv: `Yes — ₹0 forever (${free.creditsPerMonth} AI credits/mo + tracker)`, competitor: "No free tier listed" },
      { feature: "Grounding & tailoring", hexacv: "Role-specific grounded CV diffs you approve", competitor: "Focused on high-volume form automation" },
      { feature: "Account-ban exposure", hexacv: "No LinkedIn or Naukri mass-clicking bots", competitor: "Mass Easy Apply automation risks platform restrictions" },
      { feature: "Chrome autofill extension", hexacv: "Planned (not yet released)", competitor: "Available today" },
    ],
    chooseHexacv: [
      "You are applying in India and want affordable INR/UPI passes instead of paying $99–$149 upfront in USD.",
      "You want to avoid risking your LinkedIn or Naukri account with mass Easy Apply bots.",
      "You want free job search, tracking and skill matching before spending anything.",
    ],
    chooseCompetitor: [
      "You are applying mainly to US/global Easy Apply roles and accept the trade-offs of mass browser automation.",
    ],
    faq: [
      {
        q: "Why does HexaCV avoid mass Easy Apply bots?",
        a: "Aggressive automated clicking violates portal terms and can restrict candidate accounts. HexaCV prioritizes verified employer email routes and user-approved workflows.",
      },
    ],
  },
  {
    slug: "simplify",
    path: "/vs/simplify",
    competitorName: "Simplify",
    competitorUrl: "https://simplify.jobs/",
    title: "HexaCV vs Simplify for India (2026) | Pricing & Fit",
    description:
      "Compare HexaCV and Simplify (Simplify+) on India job coverage, INR vs USD pricing, ATS autofill, grounded tailoring, and Gmail Auto Apply.",
    heading: "HexaCV vs Simplify",
    intro:
      "Simplify is widely respected for its free US-focused autofill extension. HexaCV focuses on India-first discovery, INR passes, grounded tailoring and authorized email Auto Apply.",
    checkedDate: "30 December 2026",
    rows: [
      { feature: "Pricing", hexacv: HEXACV_PRICE_SUMMARY, competitor: "Free autofill & tracker; Simplify+ ~$19.99/wk, ~$39.99/mo, ~$89.99/3mo" },
      { feature: "Currency", hexacv: "INR (UPI, cards, net banking)", competitor: "USD recurring subscription" },
      { feature: "India focus", hexacv: "India-first (INR/LPA, Indian cities & IT parks)", competitor: "Primarily US/North America roles" },
      { feature: "Free tier", hexacv: `Search, matching, tracker & ${free.creditsPerMonth} AI credits/mo`, competitor: "Unlimited browser autofill, tracker & basic builder" },
      { feature: "Chrome autofill extension", hexacv: "Planned (not yet released)", competitor: "Mature, widely used extension for Workday/GH/Lever" },
      { feature: "Gmail Auto Apply", hexacv: "Authorized email Auto Apply from your own Gmail", competitor: "Paid Autopilot uses weekly credits" },
      { feature: "Grounding check", hexacv: "Deterministic check strips unsupported claims", competitor: "AI tailoring included in Simplify+" },
    ],
    chooseHexacv: [
      "You are searching in India and want pricing in INR rather than $39.99/month.",
      "You want authorized email Auto Apply for Indian roles that invite applications by email.",
      "You want one-time passes with unused sends carried over.",
    ],
    chooseCompetitor: [
      "You are applying mainly to US Workday, Greenhouse or Lever portals and want a mature free autofill extension today.",
    ],
    faq: [
      {
        q: "Can I use HexaCV and Simplify together?",
        a: "Yes. If you apply to US/global ATS portals, Simplify's free autofill extension works alongside HexaCV's grounded CV builder, India job discovery and application tracker.",
      },
    ],
  },
];

export const comparisonBySlug = (slug: string) => COMPARISONS.find(c => c.slug === slug);
