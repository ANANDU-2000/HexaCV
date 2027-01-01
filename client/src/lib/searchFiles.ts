/**
 * What search engines and AI assistants read besides the pages: the home page's
 * structured data and llms.txt. Built from the same words and plan defaults the
 * pages use, by scripts/prerender.mts.
 */
import { advertisedPerDay, DEFAULT_PLANS, PAID_TIERS, rupees } from "@shared/plans";
import { COMPARISONS } from "./comparisons";
import { HOME_FAQ, HOME_META, SEO_PAGES, seoPage } from "./marketing";

const COMPANY = { name: "HexaStack Solutions", url: "https://www.hexastacksolutions.com" };

const plansForSale = () => PAID_TIERS.map(tier => DEFAULT_PLANS[tier]).filter(plan => plan.forSale);

const planLine = (plan: ReturnType<typeof plansForSale>[number]) =>
  `${plan.credits} AI credits and up to ${plan.sends} applications sent by Hexa (up to ${advertisedPerDay(plan.sendsPerDay)} a day) for ${plan.days} days`;

export function homeGraph(site: string) {
  const company = { "@id": `${site}/#company` };
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", ...company, ...COMPANY, logo: `${site}/icon-512.png`, brand: { "@type": "Brand", name: "HexaCV" } },
      { "@type": "WebSite", name: "HexaCV", url: `${site}/`, inLanguage: "en-IN", publisher: company },
      {
        "@type": "SoftwareApplication",
        name: "HexaCV",
        url: `${site}/`,
        description: HOME_META.description,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        publisher: company,
        offers: [
          { "@type": "Offer", name: "Free", price: "0", priceCurrency: "INR", url: `${site}/pricing` },
          ...plansForSale().map(plan => ({
            "@type": "Offer",
            name: plan.name,
            description: `${planLine(plan)}. Paid once, never renews.`,
            price: String(plan.pricePaise / 100),
            priceCurrency: "INR",
            url: `${site}/pricing`,
          })),
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: HOME_FAQ.map(item => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
      {
        "@type": "VideoObject",
        name: "How HexaCV auto applies for jobs",
        description:
          "Applied to 200 jobs and no interview? See how HexaCV finds jobs that fit, writes a CV and email for each one and sends them from your own Gmail. Example data.",
        thumbnailUrl: `${site}/video/hexacv-tour.jpg`,
        contentUrl: `${site}/video/hexacv-tour.mp4`,
        uploadDate: "2027-01-01T00:00:00+05:30",
        duration: "PT39S",
      },
    ],
  };
}

/** A plain summary for AI assistants, in the llms.txt format (llmstxt.org). */
export function llmsTxt(site: string): string {
  const autoApply = seoPage("/auto-apply-jobs");
  const link = (name: string, path: string, about: string) => `- [${name}](${site}${path}): ${about}`;
  return [
    "# HexaCV",
    "",
    `> ${HOME_META.description}`,
    "",
    `HexaCV is a web app for job seekers in India, made by ${COMPANY.name} (${COMPANY.url}).`,
    "",
    ...(autoApply?.sections ?? []).flatMap(section => [
      `## ${section.heading}`,
      "",
      ...(section.points ?? []).map(point => `- ${point}`),
      ...(section.text ?? []),
      "",
    ]),
    "## Prices",
    "",
    `- Free: searching, saving and tracking jobs, and ${DEFAULT_PLANS.free.creditsPerMonth} AI credits a month.`,
    ...plansForSale().map(plan => `- ${plan.name}, ${rupees(plan.pricePaise)}: ${planLine(plan)}.`),
    "- A pass is paid once and never renews by itself. Sends are upper limits, not a promise.",
    "",
    "## Common questions",
    "",
    ...HOME_FAQ.flatMap(item => [`### ${item.q}`, "", item.a, ""]),
    "## Pages",
    "",
    link("Pricing", "/pricing", "what each pass includes today."),
    ...SEO_PAGES.map(page => link(page.name, page.path, page.description)),
    ...COMPARISONS.map(page => link(page.heading, page.path, page.description)),
    link("Privacy policy", "/privacy", "what is stored, and how Gmail access is used."),
    link("Contact and support", "/contact", "how to reach us."),
    "",
  ].join("\n");
}
