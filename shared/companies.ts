/** The company list: who is hiring, where, and how an application reaches them. */

/** Best first. "fills" and "emails" are done by Hexa; the others need the person. */
export const APPLY_WAYS = ["fills", "emails", "finish", "link"] as const;
export type ApplyWay = (typeof APPLY_WAYS)[number];

export const WAY_LABEL: Record<ApplyWay, string> = {
  fills: "Hexa fills it",
  emails: "Hexa emails it",
  finish: "You finish it",
  link: "Link only",
};

export const WAY_MEANS: Record<ApplyWay, string> = {
  fills: "Hexa fills the company's form. You check it before it goes.",
  emails: "Hexa sends your CV from your own Gmail.",
  finish: "Hexa gets your CV and answers ready. You send the form.",
  link: "We don't hold these jobs. The link opens the company's own page.",
};

export const REGIONS = ["Kerala", "India", "Gulf"] as const;
export type Region = (typeof REGIONS)[number];

export type CompanyRow = {
  name: string;
  domain: string | null;
  region: Region;
  places: string[];
  open: number;
  way: ApplyWay;
};

/** One company however its name is written: "Acme Pvt. Ltd." is "Acme". */
export const companyId = (name: string): string => {
  const words = name.toLowerCase().replace(/&/g, " and ").split(/[^a-z0-9]+/).filter(Boolean);
  while (words.length > 1 && /^(pvt|private|ltd|limited|llp|llc|inc|p|l)$/.test(words[words.length - 1])) words.pop();
  return words.join("");
};

export type LinkOnly = { name: string; domain: string; region: Region; url: string };

/** Large employers whose lists we can't read. Each page opened when checked on 1 January 2027. */
export const LINK_ONLY: LinkOnly[] = [
  { name: "UST", domain: "ust.com", region: "Kerala", url: "https://www.ust.com/en/careers" },
  { name: "Tata Elxsi", domain: "tataelxsi.com", region: "Kerala", url: "https://www.tataelxsi.com/careers" },
  { name: "TCS", domain: "tcs.com", region: "India", url: "https://www.tcs.com/careers" },
  { name: "Infosys", domain: "infosys.com", region: "India", url: "https://career.infosys.com/joblist" },
  { name: "Capgemini", domain: "capgemini.com", region: "India", url: "https://www.capgemini.com/in-en/careers/" },
  { name: "Cognizant", domain: "cognizant.com", region: "India", url: "https://careers.cognizant.com/india-en/" },
  { name: "Accenture", domain: "accenture.com", region: "India", url: "https://www.accenture.com/in-en/careers" },
  { name: "IBM", domain: "ibm.com", region: "India", url: "https://www.ibm.com/careers" },
  { name: "Google", domain: "google.com", region: "India", url: "https://www.google.com/about/careers/applications/jobs/results/?location=India" },
  { name: "Tech Mahindra", domain: "techmahindra.com", region: "India", url: "https://www.techmahindra.com/careers/" },
  { name: "LTM", domain: "ltm.com", region: "India", url: "https://www.ltm.com/careers" },
  { name: "KPMG India", domain: "kpmg.com", region: "India", url: "https://kpmg.com/in/en/careers.html" },
  { name: "Emirates Group", domain: "emirates.com", region: "Gulf", url: "https://www.emiratesgroupcareers.com/" },
  { name: "Qatar Airways", domain: "qatarairways.com", region: "Gulf", url: "https://careers.qatarairways.com/global/en" },
];

/** What a company's form requires, read from its public page. */
export type CompanyForm = {
  id: string;
  company: string;
  /** Required questions besides name, email and CV. */
  required: number;
  /** The ones nothing a person saved can answer yet. */
  missing: string[];
  checkedAt: string;
};
