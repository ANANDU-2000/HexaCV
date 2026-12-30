/**
 * Named skills we can recognise in a job listing or a profile. Deterministic on
 * purpose: aliases are spelling variants only (React ≠ Angular, SQL ≠ Postgres).
 */
type Skill = {
  name: string;
  /** Matched ignoring case. Defaults to the name itself. */
  terms?: string[];
  /** Case-sensitive pattern, for names that are also ordinary English words. */
  exact?: RegExp;
};

const SKILLS: Skill[] = [
  // Languages
  { name: "JavaScript", terms: ["javascript", "es6"] },
  { name: "TypeScript", terms: ["typescript"] },
  { name: "Python", terms: ["python"] },
  { name: "Java", terms: ["java"] },
  { name: "Kotlin", terms: ["kotlin"] },
  { name: "Swift", terms: ["swiftui"], exact: /\bSwift\b/ },
  { name: "Go", terms: ["golang"], exact: /\bGo(?=\s*[,/)])/ },
  { name: "Rust", terms: [], exact: /\bRust\b/ },
  { name: "C++", terms: ["c++"] },
  { name: "C#", terms: ["c#"] },
  { name: "PHP", terms: ["php"] },
  { name: "Ruby", terms: ["ruby", "ruby on rails"] },
  { name: "Scala", terms: ["scala"] },
  { name: "Dart", terms: ["dart"] },
  { name: "SQL", terms: ["sql"] },
  { name: "Bash", terms: ["bash", "shell scripting"] },
  // Web and mobile
  { name: "HTML", terms: ["html", "html5"] },
  { name: "CSS", terms: ["css", "css3"] },
  { name: "Tailwind CSS", terms: ["tailwind", "tailwindcss", "tailwind css"] },
  { name: "React", terms: ["react.js", "reactjs", "react native"], exact: /\bReact\b(?!\s+(?:to|quickly)\b)/ },
  { name: "React Native", terms: ["react native"] },
  { name: "Next.js", terms: ["next.js", "nextjs"] },
  { name: "Angular", terms: ["angular", "angularjs"] },
  { name: "Vue", terms: ["vue.js", "vuejs"], exact: /\bVue\b/ },
  { name: "Redux", terms: ["redux"] },
  { name: "Node.js", terms: ["node.js", "nodejs"] },
  { name: "Express", terms: ["express.js", "expressjs"] },
  { name: "Django", terms: ["django"] },
  { name: "Flask", terms: ["flask"] },
  { name: "FastAPI", terms: ["fastapi"] },
  { name: "Spring Boot", terms: ["spring boot", "springboot", "spring framework", "spring mvc"] },
  { name: ".NET", terms: [".net", "dotnet", "asp.net"] },
  { name: "Laravel", terms: ["laravel"] },
  { name: "Flutter", terms: ["flutter"] },
  { name: "Android", terms: ["android"] },
  { name: "iOS", terms: ["ios"] },
  { name: "REST APIs", terms: ["rest api", "rest apis", "restful"] },
  { name: "GraphQL", terms: ["graphql"] },
  { name: "Microservices", terms: ["microservices", "microservice"] },
  // Data
  { name: "PostgreSQL", terms: ["postgresql", "postgres"] },
  { name: "MySQL", terms: ["mysql"] },
  { name: "MongoDB", terms: ["mongodb"] },
  { name: "Redis", terms: ["redis"] },
  { name: "Elasticsearch", terms: ["elasticsearch"] },
  { name: "Kafka", terms: ["kafka"] },
  { name: "Spark", terms: ["apache spark", "pyspark"], exact: /\bSpark\b/ },
  { name: "Airflow", terms: ["airflow"] },
  { name: "Snowflake", terms: [], exact: /\bSnowflake\b/ },
  { name: "Pandas", terms: ["pandas"] },
  { name: "NumPy", terms: ["numpy"] },
  { name: "Excel", terms: ["ms excel", "microsoft excel", "advanced excel"], exact: /\bExcel\b(?!\s+(?:at|in)\b)/ },
  { name: "Power BI", terms: ["power bi", "powerbi"] },
  { name: "Tableau", terms: ["tableau"] },
  { name: "Machine Learning", terms: ["machine learning"] },
  { name: "Deep Learning", terms: ["deep learning"] },
  { name: "TensorFlow", terms: ["tensorflow"] },
  { name: "PyTorch", terms: ["pytorch"] },
  { name: "LLMs", terms: ["llm", "llms", "large language models", "generative ai", "genai"] },
  // Cloud and operations
  { name: "AWS", terms: ["aws", "amazon web services"] },
  { name: "Azure", terms: ["azure"] },
  { name: "GCP", terms: ["gcp", "google cloud"] },
  { name: "Docker", terms: ["docker"] },
  { name: "Kubernetes", terms: ["kubernetes", "k8s"] },
  { name: "Terraform", terms: ["terraform"] },
  { name: "Jenkins", terms: ["jenkins"] },
  { name: "CI/CD", terms: ["ci/cd", "cicd", "continuous integration"] },
  { name: "Linux", terms: ["linux"] },
  { name: "Git", terms: ["git", "github", "gitlab ci"] },
  { name: "Networking", terms: ["tcp/ip", "computer networks"] },
  // Testing and tools
  { name: "Selenium", terms: ["selenium"] },
  { name: "Cypress", terms: ["cypress"] },
  { name: "Playwright", terms: ["playwright"] },
  { name: "Jest", terms: [], exact: /\bJest\b/ },
  { name: "JUnit", terms: ["junit"] },
  { name: "Postman", terms: [], exact: /\bPostman\b/ },
  { name: "Jira", terms: ["jira"] },
  { name: "Figma", terms: ["figma"] },
  { name: "Data Structures", terms: ["data structures"] },
  { name: "Algorithms", terms: ["algorithms"] },
  { name: "System Design", terms: ["system design"] },
  { name: "Salesforce", terms: ["salesforce"] },
  { name: "SEO", terms: ["seo"] },
  // Business, sales, marketing, HR, finance & operations
  { name: "Tally", terms: ["tally", "tally prime", "tally erp"] },
  { name: "GST", terms: ["gst filing", "gst return", "gst reconciliation"], exact: /\bGST\b/ },
  { name: "Bookkeeping", terms: ["bookkeeping", "book keeping"] },
  { name: "Accounts Payable", terms: ["accounts payable"] },
  { name: "Accounts Receivable", terms: ["accounts receivable"] },
  { name: "Financial Modeling", terms: ["financial modeling", "financial modelling"] },
  { name: "SAP", terms: ["sap erp", "sap fico", "sap mm"], exact: /\bSAP\b/ },
  { name: "QuickBooks", terms: ["quickbooks"] },
  { name: "Zoho Books", terms: ["zoho books"] },
  { name: "CRM", terms: ["zoho crm", "microsoft dynamics"], exact: /\bCRM\b/ },
  { name: "HubSpot", terms: ["hubspot"] },
  { name: "Lead Generation", terms: ["lead generation"] },
  { name: "Cold Calling", terms: ["cold calling"] },
  { name: "B2B Sales", terms: ["b2b sales"] },
  { name: "Account Management", terms: ["account management"] },
  { name: "Negotiation", terms: ["negotiation"] },
  { name: "Digital Marketing", terms: ["digital marketing"] },
  { name: "Google Ads", terms: ["google ads", "adwords"] },
  { name: "Meta Ads", terms: ["meta ads", "facebook ads"] },
  { name: "Google Analytics", terms: ["google analytics", "ga4"] },
  { name: "Content Marketing", terms: ["content marketing"] },
  { name: "Email Marketing", terms: ["email marketing"] },
  { name: "Social Media", terms: ["social media marketing", "social media management"] },
  { name: "Copywriting", terms: ["copywriting"] },
  { name: "SEM", terms: ["search engine marketing"], exact: /\bSEM\b/ },
  { name: "Recruiting", terms: ["recruiting", "end-to-end recruitment", "technical recruitment"] },
  { name: "Talent Acquisition", terms: ["talent acquisition"] },
  { name: "Onboarding", terms: ["employee onboarding", "hr onboarding"] },
  { name: "Payroll", terms: ["payroll", "payroll processing"] },
  { name: "HRIS", terms: ["hris", "zoho people", "keka"], exact: /\bHRIS\b/ },
  { name: "Workday", terms: ["workday"] },
  { name: "Employee Relations", terms: ["employee relations"] },
  { name: "Google Sheets", terms: ["google sheets"] },
  { name: "PowerPoint", terms: ["powerpoint", "ms powerpoint"] },
  { name: "MS Office", terms: ["ms office", "microsoft office"] },
  { name: "MIS Reporting", terms: ["mis reporting", "mis report", "mis reports"] },
  { name: "Data Cleaning", terms: ["data cleaning", "data cleansing"] },
  { name: "Project Management", terms: ["project management"] },
  { name: "Customer Support", terms: ["customer support", "client support"] },
  { name: "Zendesk", terms: ["zendesk"] },
];

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// "Standalone" means not glued to other letters or digits, so "Java" never
// matches inside "JavaScript".
const PATTERNS = SKILLS.map(skill => ({
  name: skill.name,
  insensitive: skill.terms?.length
    ? new RegExp(`(?<![A-Za-z0-9_])(?:${skill.terms.map(escape).join("|")})(?![A-Za-z0-9_+#])`, "i")
    : null,
  exact: skill.exact ?? null,
}));

export const SKILL_NAMES: string[] = SKILLS.map(skill => skill.name);

export function extractSkills(text: string): string[] {
  return PATTERNS.filter(
    p => p.insensitive?.test(text) || p.exact?.test(text)
  ).map(p => p.name);
}

const CANONICAL = new Map<string, string>(
  SKILLS.flatMap(skill =>
    [skill.name, ...(skill.terms ?? [])].map(term => [term.toLowerCase(), skill.name] as [string, string])
  )
);
// "react native" is its own skill, not an alias of React.
CANONICAL.set("react native", "React Native");

/** Whether the text mentions a skill at all, however it is capitalised. For checking a rewrite against its source. */
export function mentionsSkill(text: string, name: string): boolean {
  const skill = SKILLS.find(s => s.name === name);
  if (!skill) return false;
  const lower = text.toLowerCase();
  // "I excel at teamwork" is not a mention of Excel; "sheets in excel" is.
  return extractSkills(text).includes(name) || (!!skill.exact && new RegExp(`(?<![a-z0-9])(in|using|with|ms|and|,) *${name.toLowerCase()}(?![a-z0-9+#])`).test(lower));
}

/** One spelling per skill; unknown skills are kept as the person typed them. */
export function canonicalSkill(input: string): string {
  const trimmed = input.trim().replace(/\s+/g, " ");
  return CANONICAL.get(trimmed.toLowerCase()) ?? trimmed;
}
