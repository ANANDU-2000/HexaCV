/**
 * Words for the public pages: the home page FAQ and the search landing pages.
 * The pages render from this, and the prerender script takes titles,
 * descriptions, the sitemap and structured data from the same place.
 *
 * Only say what the product does today. No job, interview or result promises.
 */
import { DEFAULT_PLANS } from "@shared/plans";

// Static text names no price: it is prerendered, and the server sets prices.
const { free } = DEFAULT_PLANS;

export type Faq = { q: string; a: string };

export type SeoPage = {
  path: string;
  /** Browser and search result title, under 60 characters. */
  title: string;
  /** Search result description, under 160 characters. */
  description: string;
  /** Short name for breadcrumbs and links. */
  name: string;
  heading: string;
  intro: string;
  cta: { label: string; href: string; needsAccount?: boolean };
  sections: { heading: string; text?: string[]; points?: string[] }[];
  faq: Faq[];
  related: string[];
  /** Extra interactive or visual blocks. */
  extra?: "start" | "start-and-samples";
};

export const HOME_META = {
  title: "HexaCV | AI job search agent for India",
  description:
    "Find matching jobs across tech, sales, HR, finance and marketing in India. Grounded resumes, authorized email Auto Apply and one-time UPI passes.",
};

export const HOME_FAQ: Faq[] = [
  {
    q: "What is HexaCV?",
    a: "An AI job-search agent for early-career graduates and professionals in India across tech, sales, HR, finance and marketing: grounded resume tailoring, job discovery with skill matching, interview practice, tracking and authorized Gmail Auto Apply.",
  },
  {
    q: "Is HexaCV free to use?",
    a: `Searching, saving and tracking jobs are free. A free account includes ${free.creditsPerMonth} credits a month for AI work. Paid passes are bought once and never renew by themselves; the Pricing page shows what each includes.`,
  },
  {
    q: "How does the AI resume builder work?",
    a: "You upload or write your CV, say which role you want, and check the suggested wording line by line. Rewrites are compared with your own text and unsupported claims are removed. Automatic checks can miss things, so read everything before you send it.",
  },
  {
    q: "Can I create job-specific resumes?",
    a: "Yes. You can tailor your CV to one job and approve each change, or make a named copy and edit it. Saved versions can be compared and restored.",
  },
  {
    q: "How does AI job matching work?",
    a: "Matching itself uses no AI: location, work mode, experience and named skills in a listing are compared with your profile. You see which you have and which you don't, with no percentage score. AI can explain the result or plan how to close a gap.",
  },
  {
    q: "Can I track job applications?",
    a: "Yes. Each application keeps its stage, follow-up and interview dates, notes and how it ended. Jobs found elsewhere can be added too. Reminders appear inside HexaCV, not by email.",
  },
  {
    q: "Does HexaCV apply to jobs for me, or promise an interview?",
    a: "Only if you switch on Auto Apply. It emails your CV from your own Gmail to addresses that employers give for applications, within limits you set, and you can cancel or stop it at any time. Website applications you submit yourself. No tool can promise an interview or a job.",
  },
  {
    q: "Is my personal information secure?",
    a: "Data travels over HTTPS and every request is checked by our server; browsers have no direct access to the database. To run an AI feature, the text it needs is sent to our AI provider. No system is perfectly secure. The Privacy Policy has the details.",
  },
  {
    q: "Can I cancel a paid plan?",
    a: "There is nothing to cancel: the pass is paid once and never renews. A full refund is available within 7 days if you have used no more than 2 of its credits. See the Refund Policy.",
  },
  {
    q: "How are AI credits used?",
    a: "One credit tailors an application, builds a resume, writes a learning plan, gives five interview questions with feedback, or covers 10 assistant messages. If an AI task fails, the credit is returned.",
  },
];

export const SEO_PAGES: SeoPage[] = [
  {
    path: "/ai-resume-builder",
    title: "AI Resume Builder for India | HexaCV",
    description:
      "An online resume maker for India that rewrites from your own experience. Upload or paste your CV, edit every line and download PDF or Word.",
    name: "AI resume builder",
    heading: "AI resume builder that sticks to your facts",
    intro:
      "Upload the CV you have, or paste your experience. HexaCV structures it, helps you word it for the role you want, and leaves every line for you to edit.",
    cta: { label: "Start my resume", href: "/builder/target" },
    extra: "start-and-samples",
    sections: [
      {
        heading: "How the resume maker works",
        points: [
          "Bring a PDF or Word file, paste text, or paste your LinkedIn profile.",
          "Say which role you are aiming for, with the job description if you have it.",
          "Check the rewrite line by line and change anything that does not sound like you.",
          "Download a PDF to send, or a Word file to keep editing.",
        ],
      },
      {
        heading: "What the AI will not do",
        text: [
          "Rewrites are compared with what you gave it, and text that does not trace back to your own words is removed. The check is automatic and can miss things, so read the result before using it.",
        ],
      },
      {
        heading: "What it costs",
        text: [
          `Editing and downloading are free. AI work uses credits: ${free.creditsPerMonth} a month on a free account, or more with a paid pass, bought once.`,
        ],
      },
    ],
    faq: [
      {
        q: "Can I make a resume without signing up?",
        a: "You can upload or paste without an account, and the draft stays in your browser. Sign in when you want the AI rewrite or to save it.",
      },
      {
        q: "Is the layout readable by applicant tracking systems?",
        a: "Every CV design is a single column with standard headings and real text, which tracking systems can read. No design can guarantee how a particular employer's system behaves.",
      },
    ],
    related: ["/resume-for-freshers", "/ats-resume-checker", "/resume-tailoring"],
  },
  {
    path: "/ats-resume-checker",
    title: "ATS Resume Checker: Find Missing Keywords | HexaCV",
    description:
      "Check your CV against a job description and see which keywords it has and which are missing. Free with an account while you have a credit left.",
    name: "ATS resume checker",
    heading: "ATS resume checker",
    intro:
      "Many employers use an applicant tracking system (ATS) to store and search applications. Compare your CV with a job description to see which of its keywords you cover and which you do not.",
    cta: { label: "Check my CV", href: "/cv?tool=ats", needsAccount: true },
    sections: [
      {
        heading: "What the check shows",
        points: [
          "Keywords from the job description that your CV already has.",
          "Keywords it does not have, so you can add the ones that are true for you.",
          "A count of how many were found. AI reads the two texts, so look through the lists yourself. It does not predict what an employer will decide.",
        ],
      },
      {
        heading: "Make a CV a system can read",
        points: [
          "Use one column and ordinary headings such as Experience, Education, Projects and Skills.",
          "Keep your name, email and phone as text, not inside an image or a header graphic.",
          "Write skills the way the listing writes them when you genuinely have them.",
          "Send PDF unless the employer asks for Word.",
        ],
      },
      {
        heading: "Do not stuff keywords",
        text: [
          "A person reads the CV after the system does. Add a skill only if you could talk about it in an interview, ideally with the project or job where you used it.",
        ],
      },
    ],
    faq: [
      {
        q: "Is the ATS check free?",
        a: `It needs a free account with at least one credit left, and the check does not use the credit up. Free accounts get ${free.creditsPerMonth} credits a month.`,
      },
      {
        q: "What score do I need to pass?",
        a: "There is no universal ATS score. Each employer sets up its system differently, so use the missing words as a checklist, not a pass mark.",
      },
    ],
    related: ["/resume-tailoring", "/ai-resume-builder", "/software-engineer-resume"],
  },
  {
    path: "/resume-for-freshers",
    title: "Resume Builder for Freshers in India | HexaCV",
    description:
      "Build a fresher resume around projects, skills and internships. A simple order to follow, what to leave out, and a free builder to make it.",
    name: "Resume for freshers",
    heading: "Resume builder for freshers",
    intro:
      "With little work experience, your projects and skills do the work. Here is an ATS-friendly resume format for freshers, and a builder to put it together.",
    cta: { label: "Build my fresher resume", href: "/builder/target" },
    extra: "start",
    sections: [
      {
        heading: "A format that works",
        points: [
          "Name, phone, email, city and links (GitHub, LinkedIn, portfolio).",
          "Two or three lines saying what you do and the kind of role you want.",
          "Skills you can actually use, grouped: languages, frameworks, tools.",
          "Two to four projects: what you built, with what, and what it does.",
          "Internships or part-time work, then education.",
          "One page is usually enough.",
        ],
      },
      {
        heading: "Write projects, not course names",
        text: [
          "Compare 'Did a web development project' with 'Built a library booking site in React and Node, with login and a waiting list'. The second tells a reader what you can do.",
          "Add a number only if you measured it. An honest sentence beats an invented percentage that you cannot explain.",
        ],
      },
      {
        heading: "What to leave out",
        points: [
          "Photo, date of birth, marital status and parents' names, unless the listing asks for them.",
          "Skill bars and star ratings.",
          "A long declaration at the end.",
        ],
      },
    ],
    faq: [
      {
        q: "I have no internship. What do I put instead?",
        a: "Projects, coursework you can show, open source contributions, competitions and volunteering where you did something concrete.",
      },
      {
        q: "Should a fresher use a two page resume?",
        a: "Rarely. One well-chosen page is easier to read.",
      },
    ],
    related: ["/software-engineer-resume", "/cover-letter-generator", "/guides/remote-jobs-india"],
  },
  {
    path: "/software-engineer-resume",
    title: "Software Engineer Fresher Resume Guide | HexaCV",
    description:
      "How to write a developer resume in India as a fresher: skills that matter, project bullets that show your work, and mistakes to avoid.",
    name: "Software engineer resume",
    heading: "Software engineer fresher resume",
    intro:
      "A developer resume is read for evidence: what you have built and what you can work with. This guide covers the parts that carry it.",
    cta: { label: "Build my developer resume", href: "/builder/target" },
    extra: "start",
    sections: [
      {
        heading: "Skills section",
        points: [
          "Group by languages, frameworks, databases and tools.",
          "Put the ones the role asks for first, if you have them.",
          "Leave out anything you could not answer a basic question about.",
        ],
      },
      {
        heading: "Project bullets",
        text: [
          "Say what the thing does, the main technology, and your part in it. For team projects, make clear what you wrote yourself.",
          "Example: 'Wrote the REST API for a canteen ordering app in Django; added order status updates so staff stopped taking orders by phone.' Use your own facts, not this one.",
        ],
      },
      {
        heading: "Links",
        points: [
          "Link a GitHub profile with a readable README on your best two repositories.",
          "A deployed demo helps if it still works. Check the link before you apply.",
        ],
      },
    ],
    faq: [
      {
        q: "Do I need a different resume for every role?",
        a: "Not a new one. Reorder skills and adjust the summary and project wording for the role, without changing any facts.",
      },
    ],
    related: ["/resume-for-freshers", "/resume-tailoring", "/ats-resume-checker"],
  },
  {
    path: "/resume-tailoring",
    title: "Tailor Your Resume to a Job Description | HexaCV",
    description:
      "Match your resume to a job without inventing anything. Get suggested changes from your own CV, accept or reject each one and download the PDF.",
    name: "Resume tailoring",
    heading: "Tailor your resume to the job description",
    intro:
      "Pick a job and one of your CVs. HexaCV suggests changes drawn from what you already wrote, and you decide which to keep.",
    cta: { label: "Find a job to tailor for", href: "/jobs" },
    sections: [
      {
        heading: "What gets tailored",
        points: [
          "The summary, so it speaks to this role.",
          "Experience and project lines, reworded where the job gives a reason.",
          "The order of your skills, with the relevant ones first.",
          "A cover letter and short answers to application questions.",
        ],
      },
      {
        heading: "You approve every change",
        text: [
          "Each suggestion shows your version and the new one together, with a switch to choose. Rewrites that add a number, skill or name that is not in your CV are thrown away before you see them.",
        ],
      },
      {
        heading: "Jobs from anywhere",
        text: [
          "Use a job found on HexaCV, or add one from another site by pasting its title, company and description.",
        ],
      },
    ],
    faq: [
      {
        q: "How many credits does tailoring use?",
        a: "One credit per application, which covers up to three drafts. If the first draft fails, the credit is returned.",
      },
      {
        q: "Will my original CV change?",
        a: "No. The changes belong to that application. Your saved CV stays as it was.",
      },
    ],
    related: ["/cover-letter-generator", "/job-application-tracker", "/ats-resume-checker"],
  },
  {
    path: "/cover-letter-generator",
    title: "Cover Letter Generator for Freshers | HexaCV",
    description:
      "Draft a short cover letter from your own CV and the job description. Choose the tone, edit every line and keep it honest. Free to try.",
    name: "Cover letter generator",
    heading: "Cover letter generator",
    intro:
      "A useful cover letter is short and specific: why this role, and the proof from your own work. Start from a draft and make it yours.",
    cta: { label: "Draft a cover letter", href: "/cv?tool=cover-letter", needsAccount: true },
    sections: [
      {
        heading: "How it works",
        points: [
          "Choose one of your saved CVs.",
          "Paste the job description.",
          "Pick a tone and length, then edit the draft.",
        ],
      },
      {
        heading: "A shape that works for freshers",
        points: [
          "One line on the role you are applying for.",
          "Two or three sentences on a project or internship that shows you can do its main task.",
          "One line on why this company, only if you have a real reason.",
          "A plain closing. Under 200 words is plenty.",
        ],
      },
      {
        heading: "Before you send it",
        text: [
          "Check names, the company and every claim. If a sentence could be sent to any employer, cut it or make it specific.",
        ],
      },
    ],
    faq: [
      {
        q: "Is the cover letter generator free?",
        a: `It uses one credit. Free accounts get ${free.creditsPerMonth} a month, and a failed draft does not use one.`,
      },
    ],
    related: ["/resume-tailoring", "/resume-for-freshers", "/job-application-tracker"],
  },
  {
    path: "/job-application-tracker",
    title: "Free Job Application Tracker | HexaCV",
    description:
      "Track job applications in one place: stages, notes and follow-up dates, for jobs found on HexaCV or anywhere else. Tracking uses no credits.",
    name: "Job application tracker",
    heading: "Job application tracker",
    intro:
      "Know what you sent, where it stands and who to follow up with, without keeping a spreadsheet.",
    cta: { label: "Open my tracker", href: "/applications", needsAccount: true },
    sections: [
      {
        heading: "What you can track",
        points: [
          "Stages: preparing, ready to apply, applied, interview, offer, not selected and withdrawn.",
          "Notes and a follow-up date for each application.",
          "The CV you used, with any tailored changes and cover letter.",
          "Jobs from other sites, added by hand.",
        ],
      },
      {
        heading: "Follow up without guessing",
        text: [
          "Set a date when you apply. When it arrives, the application shows up on your Today screen as a follow-up that is due.",
        ],
      },
      {
        heading: "What you need",
        text: [
          "A free account and one CV on it. Tracking does not use credits; only AI drafting does.",
        ],
      },
    ],
    faq: [
      {
        q: "Does it mark jobs as applied automatically?",
        a: "No. HexaCV does not see what you do on the employer's site, so you mark it yourself.",
      },
    ],
    related: ["/resume-tailoring", "/guides/remote-jobs-india", "/cover-letter-generator"],
  },
  {
    path: "/guides/remote-jobs-india",
    title: "Remote Jobs for Freshers in India: A Guide | HexaCV",
    description:
      "How to search for entry level remote jobs from India: read location rules, spot scams, show the right proof and keep track.",
    name: "Remote jobs in India",
    heading: "Remote jobs for freshers in India",
    intro:
      "Entry level remote roles exist, but many listings that say remote still limit where you can live. A little care saves a lot of wasted applications.",
    cta: { label: "See remote jobs", href: "/jobs?mode=remote" },
    sections: [
      {
        heading: "Read the location line first",
        points: [
          "'Remote, India' or 'Remote, APAC' usually includes you.",
          "'Remote, US' or 'Remote, EU' usually needs the right to work there.",
          "Check required overlap hours. A role can be remote and still expect evenings.",
          "Some 'remote' listings are hybrid in the details, with office days each week.",
        ],
      },
      {
        heading: "Signs a listing is a scam",
        points: [
          "You are asked to pay for training, a laptop, a kit or a placement.",
          "Contact happens only on a messaging app, from a personal address.",
          "An offer arrives without any real interview.",
          "You are asked for bank details or ID scans before there is a written offer.",
        ],
      },
      {
        heading: "Show you can work remotely",
        points: [
          "A finished project with a clear README.",
          "Short, clear writing in your application.",
          "Any work you did with a team online: open source, a club project, a freelance task.",
        ],
      },
      {
        heading: "Search on HexaCV",
        text: [
          "On the jobs page, set work mode to Remote and keep Early career on. Open the listing and check the employer's own page for the location rules before applying.",
        ],
      },
    ],
    faq: [
      {
        q: "Do remote jobs pay less for freshers?",
        a: "It depends on the employer. Look for a stated salary and ask early if there is none.",
      },
    ],
    related: ["/resume-for-freshers", "/job-application-tracker", "/software-engineer-resume"],
  },
];

export const seoPage = (path: string) => SEO_PAGES.find(page => page.path === path);
