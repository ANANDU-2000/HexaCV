/** Job, career profile and match shapes shared by the server and the web app. */
export const JOB_SOURCE_TYPES = ["greenhouse", "lever", "jsearch"] as const;
export type JobSourceType = (typeof JOB_SOURCE_TYPES)[number];

export const WORK_MODES = ["remote", "hybrid", "onsite"] as const;
export type WorkMode = (typeof WORK_MODES)[number] | "unknown";

export type JobLevel = "intern" | "entry" | "mid" | "senior" | "unknown";

/** Dates are ISO strings. Anything a source did not say is null or "unknown". */
export type JobSummary = {
  id: string;
  title: string;
  company: string;
  location: string;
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
  workModes: Array<(typeof WORK_MODES)[number]>;
  targetRoles: string[];
  /** Highest qualification; "" until the person says. */
  education: Education;
  /** Kinds of employment they would take. Empty means any. */
  employmentTypes: EmploymentType[];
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
  updatedAt: null,
};

export type CheckStatus = "meets" | "differs" | "unknown";

export type EligibilityCheck = {
  label: "Location" | "Work mode" | "Experience" | "Education" | "Job type";
  status: CheckStatus;
  detail: string;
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
  "Kolkata",
  "Ahmedabad",
  "Jaipur",
  "Coimbatore",
  "Indore",
  "Chandigarh",
] as const;
