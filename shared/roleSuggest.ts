/** Role names offered while someone types. Free text is still accepted. */
export const ROLE_NAMES: readonly string[] = [
  // AI and data
  "AI Engineer", "AI/ML Engineer", "Generative AI Engineer", "Machine Learning Engineer", "Prompt Engineer", "NLP Engineer",
  "Computer Vision Engineer", "MLOps Engineer", "Data Scientist", "Data Analyst", "Data Engineer", "Business Analyst",
  "Business Intelligence Analyst", "Power BI Developer", "MIS Executive", "Database Administrator",
  // Software
  "Software Engineer", "Software Developer", "Frontend Developer", "Backend Developer", "Full Stack Developer", "Web Developer",
  "React Developer", "Angular Developer", "Node.js Developer", "Python Developer", "Java Developer", "PHP Developer",
  ".NET Developer", "MERN Stack Developer", "Android Developer", "iOS Developer", "Flutter Developer", "WordPress Developer",
  "Game Developer", "Embedded Engineer", "DevOps Engineer", "Cloud Engineer", "Site Reliability Engineer",
  "Cyber Security Analyst", "Network Engineer", "System Administrator", "Technical Support Engineer",
  "QA Engineer", "Software Tester", "Automation Test Engineer",
  // Product and design
  "Product Manager", "Project Manager", "Scrum Master", "UI/UX Designer", "Graphic Designer", "Video Editor", "Motion Designer",
  // Business
  "Sales Executive", "Business Development Executive", "Inside Sales Executive", "Relationship Manager", "Customer Support Executive",
  "Customer Success Manager", "Operations Executive", "HR Executive", "Recruiter", "Talent Acquisition Specialist",
  "Marketing Executive", "Digital Marketing Executive", "SEO Specialist", "Social Media Executive", "Content Writer",
  "Accountant", "Senior Accountant", "Accounts Manager", "Finance Analyst", "Office Administrator", "Data Entry Operator",
  "Supply Chain Executive", "Purchase Executive",
  // Engineering, health, teaching
  "Civil Engineer", "Site Engineer", "Quantity Surveyor", "Mechanical Engineer", "Electrical Engineer", "Electronics Engineer",
  "Nurse", "Pharmacist", "Lab Technician", "Teacher", "Trainer",
];

const words = (text: string) => text.toLowerCase().split(/[\s/().-]+/).filter(Boolean);

/**
 * Roles whose words start with each word typed, so "ai eng" finds "AI Engineer"
 * and "full dev" finds "Full Stack Developer". Names that start with the text come first.
 */
export function suggestRoles(typed: string, exclude: readonly string[] = [], limit = 6): string[] {
  const query = words(typed);
  if (typed.trim().length < 2 || !query.length) return [];
  const taken = new Set(exclude.map(role => role.trim().toLowerCase()));
  const start = typed.trim().toLowerCase();
  return ROLE_NAMES.filter(role => {
    const name = words(role);
    return !taken.has(role.toLowerCase()) && query.every(part => name.some(word => word.startsWith(part)));
  })
    .sort((a, b) => Number(b.toLowerCase().startsWith(start)) - Number(a.toLowerCase().startsWith(start)))
    .slice(0, limit);
}

/** The role being typed in a comma separated field, and the ones already there. */
export function lastRole(value: string): { before: string[]; typed: string } {
  const parts = value.split(",");
  const typed = parts.pop() ?? "";
  return { before: parts.map(p => p.trim()).filter(Boolean), typed: typed.trim() };
}
