/** Which company and which job site a listing belongs to, so their logos can be shown. */
import type { JobSummary } from "./jobs";

/** Anyone can have an address or a page here, so it says nothing about the company. */
const SHARED_MAIL = /^(gmail|googlemail|yahoo|ymail|outlook|hotmail|live|msn|icloud|me|aol|rediffmail|zoho|zohomail|proton|protonmail|mail|gmx)\.[a-z.]+$/;

export type Site = { name: string; domain: string };

const SITES: Site[] = [
  { name: "Infopark", domain: "infopark.in" },
  { name: "Technopark", domain: "technopark.in" },
  { name: "Greenhouse", domain: "greenhouse.io" },
  { name: "Lever", domain: "lever.co" },
  { name: "Ashby", domain: "ashbyhq.com" },
  { name: "SmartRecruiters", domain: "smartrecruiters.com" },
  { name: "LinkedIn", domain: "linkedin.com" },
  { name: "Naukri", domain: "naukri.com" },
  { name: "Indeed", domain: "indeed.com" },
  { name: "Foundit", domain: "foundit.in" },
  { name: "Internshala", domain: "internshala.com" },
  { name: "Glassdoor", domain: "glassdoor.co.in" },
  { name: "Shine", domain: "shine.com" },
  { name: "Wellfound", domain: "wellfound.com" },
  { name: "Instahyre", domain: "instahyre.com" },
  { name: "Apna", domain: "apna.co" },
];

/** Companies whose jobs sit on a hiring service, where neither link nor email gives their own site. */
const KNOWN: Record<string, string> = {
  paytm: "paytm.com", swiggy: "swiggy.com", okta: "okta.com", mongodb: "mongodb.com", zscaler: "zscaler.com",
  nielseniq: "nielseniq.com", meesho: "meesho.com", databricks: "databricks.com", "sarvam ai": "sarvam.ai",
  stripe: "stripe.com", rubrik: "rubrik.com", "hevo data": "hevodata.com", experian: "experian.com",
  highradius: "highradius.com", inmobi: "inmobi.com", razorpay: "razorpay.com", eurofins: "eurofins.com",
  freshworks: "freshworks.com", zeta: "zeta.tech", gitlab: "gitlab.com", hackerrank: "hackerrank.com",
  mindtickle: "mindtickle.com", cred: "cred.club", elastic: "elastic.co", twilio: "twilio.com",
  groww: "groww.in", commvault: "commvault.com", druva: "druva.com", samsara: "samsara.com",
  deloitte: "deloitte.com", ey: "ey.com", hcltech: "hcltech.com", wipro: "wipro.com", pwc: "pwc.com", "quest global": "quest-global.com",
  binance: "binance.com", bybit: "bybit.com", careem: "careem.com", tamara: "tamara.co", aldar: "aldar.com", accor: "accor.com",
  "delivery hero": "deliveryhero.com", "etihad airways": "etihad.com", abbvie: "abbvie.com", ziina: "ziina.com", thoughtworks: "thoughtworks.com",
  "bosch group": "bosch.com", nagarro: "nagarro.com", ubisoft: "ubisoft.com", unacademy: "unacademy.com", cars24: "cars24.com",
  coinbase: "coinbase.com", "observe.ai": "observe.ai", airbnb: "airbnb.com",
};

const DOMAIN = /^(?=.{4,100}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;
export const isDomain = (value: string) => DOMAIN.test(value);

const hostOf = (url: string | null | undefined): string => {
  try {
    return new URL(url ?? "").hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
};
const on = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

/** The job site a link or a publisher's name belongs to. */
export function siteOf(url: string | null | undefined, publisher?: string | null): Site | null {
  const said = publisher?.trim().toLowerCase();
  const host = hostOf(url);
  return SITES.find(site => said === site.name.toLowerCase()) ?? SITES.find(site => !!host && on(host, site.domain)) ?? null;
}

/** The company's own domain, or null when nothing shows it. Never guessed from the name. */
export function companyDomain({ company, email, url }: { company: string; email?: string | null; url?: string | null }): string | null {
  const known = KNOWN[company.trim().toLowerCase()];
  if (known) return known;
  const mail = email?.split("@")[1]?.toLowerCase().trim() ?? "";
  if (isDomain(mail) && !SHARED_MAIL.test(mail) && !siteOf(`https://${mail}`)) return mail;
  const host = hostOf(url);
  return isDomain(host) && !siteOf(url) ? host : null;
}

export const jobDomain = (job: Pick<JobSummary, "company" | "applyEmail" | "applyUrl">) =>
  companyDomain({ company: job.company, email: job.applyEmail, url: job.applyUrl });
