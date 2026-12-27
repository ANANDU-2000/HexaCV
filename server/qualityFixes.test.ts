/** The faults found by reading real output: each stays fixed. */
import { describe, expect, it } from "vitest";
import { applyAsks, asksOwnDetails, plainAddresses } from "@shared/applyAsks";
import type { Application } from "@shared/applications";
import { layoutCv } from "@shared/cvPdf";
import { rolesIn } from "@shared/hiring";
import type { ResumeSection } from "@shared/types";
import { addedClaims, addedStockPhrases, withoutBackReference } from "@shared/writingRules";
import { describedAsWritten, ownHeadline } from "./cv/parsedChecks";
import { reorderSkills } from "@shared/applications";
import { framedLetter } from "./applications/draft";
import { subjectFor } from "./applications/email";
import { isSafeRewrite } from "./applications/guard";
import { datedItems, employmentAsWritten, studiesAsWritten, titlesAsWritten, withoutEcho } from "./cv/parsedChecks";
import { EMPTY_PROFILE } from "@shared/jobs";
import { minYearsOf, normalizeJob } from "./jobs/normalize";
import { byFit } from "./jobs/search";
import { findEmails } from "./recipients";

describe("what a post asks for", () => {
  it("reads a required subject, a reference and what to include", () => {
    const asks = applyAsks(
      'To apply, email your resume to jo [at] acme [dot] com with "HN – DevOps Engineer" in the subject and include:\n' +
        "Your resume or LinkedIn profile.\nA project link and the role you played.\nMust be based in Canada."
    );
    expect(asks.subject).toBe("HN – DevOps Engineer");
    expect(asks.instructions.map(i => i.text)).toContain("A project link and the role you played.");
    expect(asks.instructions.find(i => i.text.startsWith("A project link"))?.yours).toBe(true);
    expect(asks.requirements).toEqual(["Must be based in Canada."]);
    expect(asks.wantsLinks).toBe(true);
    // The location is filled in for them, so it isn't theirs to write.
    expect(applyAsks("Email a@b.co and tell us where you're based.").instructions[0].yours).toBe(false);
  });

  it("reads the other ways of saying it", () => {
    expect(applyAsks("Send your resume to a@b.co and include subject line “HN”.").subject).toBe("HN");
    expect(applyAsks("Apply: a@b.co (please mention HN)").subject).toBe("HN");
    expect(applyAsks("Apply: send your CV to a@b.co, quoting A01-IN.").reference).toBe("A01-IN");
    expect(applyAsks("Email a@b.co with your resume and where you're based.").wantsLocation).toBe(true);
    expect(applyAsks("We build billing software. Our team is small.")).toMatchObject({ instructions: [], requirements: [], subject: "", reference: "" });
  });

  it("puts the asked words and code in the subject", () => {
    expect(subjectFor("Software Engineer", "Arjun Menon", "HN", "")).toBe("HN - Software Engineer - Arjun Menon");
    expect(subjectFor("DevOps Engineer", "Priya", "HN – DevOps Engineer", "")).toBe("HN – DevOps Engineer - Priya");
    expect(subjectFor("AI Engineer", "Anu", "", "A01-IN")).toBe("Application for AI Engineer - Anu (ref A01-IN)");
  });

  it("finds an address written to avoid robots, and one after 'Apply:'", () => {
    expect(plainAddresses("marius[at]goareo.com and tim (at) braidfi (dot) com")).toBe("marius@goareo.com and tim@braidfi.com");
    expect(plainAddresses("Meet us (at) the office.")).toBe("Meet us (at) the office.");
    expect(findEmails("Apply: recruitment@maspartner.com (please mention HN)").emails[0]?.email).toBe("recruitment@maspartner.com");
    expect(findEmails("To apply, email your resume to tim [at] braidfi.com").emails[0]?.email).toBe("tim@braidfi.com");
  });

  it("separates several roles, and leaves one role alone", () => {
    expect(rolesIn("Accounting Executive, Sr. Accounting Executive, Content Writer, Graphic")).toHaveLength(3);
    expect(rolesIn("Software Engineer & Data Analyst")).toHaveLength(2);
    expect(rolesIn("Engineering Manager (Ruby on Rails), Robotics Engineer")).toHaveLength(2);
    for (const one of ["Generative AI Engineer – LLM, RAG, Python", "Front-end / Back-end Developer", "Senior Software Engineer, Backend", "UI/UX Designer"]) {
      expect(rolesIn(one)).toEqual([]);
    }
  });

  it("doesn't take a team's combined years as the requirement", () => {
    expect(minYearsOf("A team with 20+ years of combined experience. You have 3+ years of experience.")).toBe(3);
  });
});

describe("only what was written", () => {
  const safe = (old: string, next: string) => isSafeRewrite(old, next, old, old);

  it("refuses a bigger verb or an added purpose, and accepts a capitalised skill", () => {
    expect(safe("Handled data entry.", "Managed data entry tasks.")).toBe(false);
    expect(safe("Made a todo app.", "Developed a todo app to manage daily tasks.")).toBe(false);
    expect(safe("prepare month end closing sheet in excel", "Prepare month-end closing sheets in Excel.")).toBe(true);
    expect(addedClaims("Added indexes to improve query speed", "Improved query speed by adding indexes")).toEqual([]);
  });

  it("doesn't finish a job title or name an employer the CV didn't", () => {
    const [job] = titlesAsWritten([{ role: "Billing Assistant", company: "Shop" }], "worked in a shop billing for some months.");
    expect(job).toMatchObject({ role: "Billing", company: "" });
    const [real] = titlesAsWritten([{ role: "Sales Assistant", company: "Shop" }], "Sales Assistant, Shop, 2024");
    expect(real).toMatchObject({ role: "Sales Assistant", company: "Shop" });
  });

  it("keeps part-time, course dates, study dates and grade names, and drops an unwritten issuer", () => {
    const source =
      "New Harisree Agency | Part-time\nData Analytics bootcamp, SkillForge Institute, Aug 2025 - Dec 2025\n" +
      "Master of Computer Applications Aug 2023 – Sep 2025\nCGPA 8.2\nAWS Certified Developer - Associate, 2023";
    expect(employmentAsWritten([{ role: "Associate", company: "New Harisree Agency" }], source)[0].company).toBe("New Harisree Agency (Part-time)");
    const [course] = datedItems([{ items: [{ title: "Data Analytics bootcamp", subtitle: "SkillForge Institute" }] }], source);
    expect(course.items[0].subtitle).toBe("SkillForge Institute, Aug 2025 - Dec 2025");
    const studies = studiesAsWritten(
      [{ degree: "Master of Computer Applications", graduationDate: "Sep 2025", gpa: "8.2" }],
      [{ issuer: "Amazon Web Services" }],
      source
    );
    expect(studies.educations[0]).toMatchObject({ graduationDate: "Aug 2023 – Sep 2025", gpa: "CGPA 8.2" });
    expect(studies.certifications[0].issuer).toBe("");
  });

  it("shows a one-line project once", () => {
    const [echo, real] = withoutEcho([
      { name: "Sales dashboard in Power BI using a public dataset", description: "Built a sales dashboard in Power BI using a public dataset" },
      { name: "Library system for my college", description: "Tracks loans and fines in MySQL" },
    ]);
    expect(echo.description).toBe("");
    expect(real.description).toBe("Tracks loans and fines in MySQL");
  });
});

describe("a letter after the checks", () => {
  const app = { job: { title: "Data Analyst", company: "Acme" } } as Application;
  const body =
    "In addition to my work in production, I built a sales dashboard in Power BI and analysed machine downtime with Python and pandas over public data.";
  const letter = (...middle: string[]) => ["Dear Hiring Manager,", ...middle, "Sincerely,\nSuresh"].join("\n\n");

  it("opens with the role and says nothing about the posting", () => {
    const framed = framedLetter(app, letter(`Your posting asks for SQL. ${body}`, "I look forward to hearing from you."));
    expect(framed).toContain("I'm applying for the Data Analyst role at Acme.\n\nI built a sales dashboard");
    expect(framed).not.toMatch(/posting|In addition/);
  });

  it("catches completion, setting and purpose the CV never states", () => {
    const studied = "studied BSc computer science. i made a portfolio website. Linux";
    expect(addedClaims("Having completed a BSc", studied)).toEqual(["completed"]);
    expect(addedClaims("working in Linux environments", studied)).toEqual(["environments"]);
    expect(addedClaims("Built a website to showcase projects", studied)).toEqual(["to showcase"]);
    expect(addedClaims("Completed the course", "I completed the course in 2024")).toEqual([]);
    expect(addedStockPhrases("I am prepared to apply my foundational skills.")).toEqual(["prepared to apply my"]);
  });

  it("drops a headline or a project description the reader made up", () => {
    const source = "Fathima K\ni made a portfolio website and a todo app.\nworked in a shop billing for some months.";
    expect(ownHeadline("Billing Assistant", source, [{ role: "Billing" }])).toBe("");
    const [made, kept] = describedAsWritten(
      [{ description: "A personal portfolio website showcasing projects and skills." }, { description: "Made a todo app" }],
      source
    );
    expect(made.description).toBe("");
    expect(kept.description).toBe("Made a todo app");
  });

  it("keeps the person's group order among groups the job names", () => {
    const groups = [
      { category: "Design", skills: ["Figma"] },
      { category: "GenAI", skills: ["RAG", "LangChain"] },
      { category: "DevOps", skills: ["Jest", "Docker", "Git"] },
    ];
    expect(reorderSkills(groups, ["LangChain", "Docker", "Git"]).map(g => g.skills.join(" "))).toEqual([
      "LangChain RAG",
      "Docker Git Jest",
      "Figma",
    ]);
  });

  it("leaves years asked for out of the subject", () => {
    expect(subjectFor("Software Engineer (~3 YOE)", "Arjun", "HN", "")).toBe("HN - Software Engineer - Arjun");
  });

  it("reads an address after 'Apply here', and no list numbers or combined years", () => {
    const asks = applyAsks("To apply, email a@b.co and include:\n1. Your resume.\n2. A link.\nOur team has 20+ years of combined experience.");
    expect(asks.instructions.map(line => line.text)).not.toContain("1.");
    expect(asks.requirements).toEqual([]);
    expect(findEmails("Apply here: marius[at]goareo.com and mention the role.").emails.length).toBe(1);
  });

  it("takes off an opening that points at a missing sentence", () => {
    expect(withoutBackReference("During that internship, I built pages.")).toBe("I built pages.");
    expect(withoutBackReference("During my degree I built pages.")).toBe("During my degree I built pages.");
  });

  it("is dropped when next to nothing is left", () => {
    expect(framedLetter(app, letter("I look forward to hearing from you."))).toBe("");
  });
});

describe("page breaks", () => {
  const sections = (filler: number): ResumeSection[] => [
    { id: "h", type: "header", order: 1, visible: true, content: { header: { name: "Asha Nair", email: "a@example.test", phone: "", location: "", links: [] } } },
    {
      id: "e",
      type: "experience",
      order: 2,
      visible: true,
      content: {
        experiences: Array.from({ length: 6 }, (_, job) => ({
          id: `${job}`,
          company: `Company ${job}`,
          role: `Role ${job}`,
          startDate: "Jan 2020",
          endDate: "Jan 2021",
          current: false,
          // The first job's one-line bullets move everything below it down a line at a time.
          description:
            job === 0
              ? Array.from({ length: filler }, (_, i) => `Bullet ${job}-${i}`)
              : Array.from({ length: 6 }, (_, i) => `Bullet ${job}-${i} ${"that runs on to a second line of the page ".repeat(3)}`),
        })),
      },
    },
  ];

  it("never leaves a job title or a heading away from what follows it, at any length", () => {
    for (let filler = 1; filler <= 60; filler++) {
      const { items } = layoutCv(sections(filler));
      for (let job = 0; job < 6; job++) {
        const title = items.find(item => item.text === `Role ${job}`)!;
        const company = items.find(item => item.text === `Company ${job}`)!;
        // Every line of the first bullet, so it is neither orphaned nor split.
        const at = items.findIndex(item => item.text === `Company ${job}`);
        const next = items.findIndex((item, i) => i > at + 1 && item.text.startsWith("Bullet "));
        const bullet = items.slice(at + 1, next < 0 ? at + 2 : next);
        expect([company.page, ...bullet.map(line => line.page)], `${filler} bullets, job ${job}`).toEqual(Array(bullet.length + 1).fill(title.page));
      }
      const heading = items.find(item => item.heading)!;
      expect(heading.page).toBe(items.find(item => item.text === "Role 0")!.page);
    }
  });
});

describe("fit for the person", () => {
  const job = (title: string, matched: string[]) => ({
    job: { title } as never,
    match: { checks: [], matched, missing: [] },
  });

  it("puts their own role ahead of another technology that shares more skills", () => {
    const profile = { ...EMPTY_PROFILE, targetRoles: ["Python Developer"], skills: ["Python", "HTML", "CSS", "JavaScript"] };
    const rows = [job("Freelance Wordpress Developer", ["HTML", "CSS", "JavaScript"]), job("Python Developer", ["Python"])];
    expect(rows.sort(byFit(profile)).map(r => (r.job as { title: string }).title)).toEqual(["Python Developer", "Freelance Wordpress Developer"]);
  });

  it("reads the years a title asks for", () => {
    const listed = normalizeJob("infopark", "infopark-all", {
      externalId: "1",
      title: "Oracle APEX Developer:Required Experience 6+ years",
      company: "Acme",
      location: "Kochi",
      applyUrl: "https://example.com/1",
      descriptionText: "Role purpose: build internal tools.",
    });
    expect(listed?.minYears).toBe(6);
  });
});

describe("what a post asks for", () => {
  const post = 'How to Apply: Email your resume with the subject "Software Engineer" and include the following details to be considered.\n1. Your experience in IT.\n2. Current location.\n3. Notice period required to join.\n4. Current remuneration and expected salary.';

  it("reads the list that follows, not only the first line", () => {
    expect(applyAsks(post).wantsLocation).toBe(true);
    expect(asksOwnDetails(post)).toBe(true);
    expect(asksOwnDetails("Send your resume to jobs@acme.in")).toBe(false);
  });
});
