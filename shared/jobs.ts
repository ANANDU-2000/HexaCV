/** Job, career profile and match shapes shared by the server and the web app. */
export const JOB_SOURCE_TYPES = ["greenhouse", "lever", "ashby", "smartrecruiters", "workable", "successfactors", "phenom", "jsearch", "adzuna", "jooble", "technopark", "infopark"] as const;
export type JobSourceType = (typeof JOB_SOURCE_TYPES)[number];

/** Gulf countries whose jobs are kept, apart from the jobs in India. */
export const GULF_COUNTRIES = ["UAE", "Saudi Arabia", "Qatar", "Kuwait", "Bahrain", "Oman"] as const;
export type GulfCountry = (typeof GULF_COUNTRIES)[number];

/** Read one page at a time, so they come after the quick ones in a refresh. */
export const isBigBoard = (source: JobSourceType): boolean => source === "successfactors" || source === "phenom";

/** Public company ATS feeds (direct employer boards, not third-party aggregators). */
/** Sources that are a search query, not one company's board. */
export const isSearchSource = (source: JobSourceType): boolean => source === "jsearch" || source === "adzuna" || source === "jooble";
export const DIRECT_ATS_SOURCES: readonly JobSourceType[] = ["greenhouse", "lever", "ashby", "smartrecruiters", "workable", "successfactors", "phenom"];
export const isDirectAts = (source: JobSourceType): boolean => DIRECT_ATS_SOURCES.includes(source);

export const WORK_MODES = ["remote", "hybrid", "onsite"] as const;
export type WorkMode = (typeof WORK_MODES)[number] | "unknown";

export type JobLevel = "intern" | "entry" | "mid" | "senior" | "unknown";

/**
 * How an application address is known. "asked": the listing asks for a CV there.
 * "official": the company's own hiring page does. "contact": the listing only
 * names it, so the person confirms it once.
 */
export type EmailBasis = "asked" | "official" | "contact";

/** Dates are ISO strings. Anything a source did not say is null or "unknown". */
export type JobSummary = {
  id: string;
  title: string;
  company: string;
  location: string;
  /** Set only for a job in the Gulf. Every other job is in India. */
  country?: GulfCountry;
  cities: string[];
  workMode: WorkMode;
  level: JobLevel;
  /** Lowest number of years the listing asks for. */
  minYears: number | null;
  isTech: boolean;
  /** Skills named in the listing that we recognise. */
  skills: string[];
  employmentType: string | null;
  salary: string | null;
  postedAt: string | null;
  source: JobSourceType;
  /** Where the listing was published, when a search source reports it. */
  publisher: string | null;
  applyUrl: string;
  /** An address the listing gives for applications, when it gives one. */
  applyEmail?: string | null;
  /** The listing's own words when it only takes people allowed to work elsewhere. */
  workRule?: string | null;
  emailBasis?: EmailBasis | null;
  /** The words the address came with, and the company page when that proved it. */
  emailNote?: string | null;
  /** Last day to apply, when the listing gives one. */
  closesAt?: string | null;
  /** Attend in person; never applied to by email. */
  walkIn?: boolean;
  /** Plain warning reasons when a listing shows scam/consultancy signals. */
  cautionFlags?: string[];
  firstSeenAt: string;
  lastSeenAt: string;
};

export type JobDetail = JobSummary & {
  description: string;
  status: "open" | "closed";
};

export const EDUCATION_LEVELS = ["", "diploma", "bachelors", "masters", "doctorate"] as const;
export type Education = (typeof EDUCATION_LEVELS)[number];
export const EDUCATION_LABEL: Record<Education, string> = {
  "": "Not stated",
  diploma: "Diploma",
  bachelors: "Bachelor's degree",
  masters: "Master's degree",
  doctorate: "Doctorate",
};

export const EMPLOYMENT_TYPES = ["full-time", "internship", "contract", "part-time"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export type CareerProfile = {
  headline: string;
  skills: string[];
  /** Null until the person says. */
  yearsExperience: number | null;
  cities: string[];
  /** Empty means any. */
  workModes: Array<(typeof WORK_MODES)[number]>;
  targetRoles: string[];
  /** Highest qualification; "" until the person says. */
  education: Education;
  /** Kinds of employment they would take. Empty means any. */
  employmentTypes: EmploymentType[];
  /** States they would work in, besides the cities above. */
  states: IndianState[];
  /** Would move for a job outside their cities and states. */
  relocate: boolean;
  /** Lowest yearly pay they would take, in lakh rupees. Null means no minimum. */
  minSalaryLpa: number | null;
  /** Never suggest or apply to these. */
  excludedCompanies: string[];
  updatedAt: string | null;
};

export const EMPTY_PROFILE: CareerProfile = {
  headline: "",
  skills: [],
  yearsExperience: null,
  cities: [],
  workModes: [],
  targetRoles: [],
  education: "",
  employmentTypes: [],
  states: [],
  relocate: false,
  minSalaryLpa: null,
  excludedCompanies: [],
  updatedAt: null,
};

export type CheckStatus = "meets" | "differs" | "unknown";

export type EligibilityCheck = {
  label: "Location" | "Work mode" | "Experience" | "Level" | "Education" | "Job type" | "Salary" | "Company" | "Work permit";
  status: CheckStatus;
  detail: string;
  /** A difference here rules the job out, unlike a missing skill. */
  required?: boolean;
};

export type JobMatch = {
  checks: EligibilityCheck[];
  matched: string[];
  missing: string[];
};

export const CITIES = [
  "Bengaluru",
  "Hyderabad",
  "Pune",
  "Chennai",
  "Mumbai",
  "Gurugram",
  "Noida",
  "Delhi",
  "Kochi",
  "Thiruvananthapuram",
  "Thrissur",
  "Kolkata",
  "Ahmedabad",
  "Jaipur",
  "Coimbatore",
  "Indore",
  "Chandigarh",
] as const;

export type City = (typeof CITIES)[number];

export const STATE_CITIES = {
  Karnataka: ["Bengaluru"],
  Telangana: ["Hyderabad"],
  Maharashtra: ["Pune", "Mumbai"],
  "Tamil Nadu": ["Chennai", "Coimbatore"],
  Kerala: ["Kochi", "Thiruvananthapuram", "Thrissur"],
  Haryana: ["Gurugram"],
  "Uttar Pradesh": ["Noida"],
  Delhi: ["Delhi"],
  "West Bengal": ["Kolkata"],
  Gujarat: ["Ahmedabad"],
  Rajasthan: ["Jaipur"],
  "Madhya Pradesh": ["Indore"],
  Chandigarh: ["Chandigarh"],
} as const satisfies Record<string, readonly City[]>;

export type IndianState = keyof typeof STATE_CITIES;
export const STATES = Object.keys(STATE_CITIES) as IndianState[];
