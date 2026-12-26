import { beforeEach, describe, expect, it } from "vitest";
import type { Application } from "@shared/applications";
import { checkCv } from "@shared/cvCheck";
import type { ResumeSection } from "@shared/types";
import { composeEmail, supportedSentences, teamName } from "./applications/email";
import { withoutRepeats, withoutSecondNaming } from "@shared/writingRules";
import { keepCvFile, listCvFiles, MAX_CV_FILES, readCvFile } from "./cv/originals";
import { PdfError, cvFileName, printable, renderCvPdf } from "./cv/pdf";
import { extractText } from "./fileParser";
import { resetStoreForTests } from "./store";

const sections = [
  { id: "h", type: "header", order: 1, visible: true, content: { header: { name: "Asha Nair", email: "asha@example.test", phone: "90000 00000", location: "Kochi", links: [] } } },
  { id: "s", type: "skills", order: 2, visible: true, content: { skills: [{ category: "Web", skills: ["React", "JavaScript"] }] } },
  { id: "p", type: "projects", order: 3, visible: true, content: { projects: [{ id: "1", name: "Bus Tracker", description: "A React app that shows buses, built for ₹0.", technologies: ["React"] }] } },
] as ResumeSection[];

const app = {
  sections,
  job: { title: "React Developer", company: "Acme", location: "Kochi", applyUrl: null, description: "We need React and Java. 3 years." },
} as Application;

describe("email sentences", () => {
  const teacher = {
    sections: [
      { id: "e", type: "experience", order: 1, visible: true, content: { experiences: [{ id: "1", role: "Accounts Teacher", company: "St. Mary's Public School", startDate: "Jun 2021", current: true, description: ["Taught GSTR-1 filing to 40 students."] }] } },
    ] as ResumeSection[],
    job: { title: "Online Accounts Tutor", company: "Tutorwise", description: "Teach accounts online." },
  } as Application;

  it("keeps the person's own words, whatever their punctuation", () => {
    const own = "I am applying for the Online Accounts Tutor role. As Accounts Teacher at St. Mary's Public School, I taught GSTR-1 filing to 40 students.";
    expect(supportedSentences(teacher, own).join(" ")).toBe(own);
  });

  it("never claims a language or tool only the job names", () => {
    const hindi = { ...teacher, job: { ...teacher.job, description: "Teach accounts online. Good Hindi required." } } as Application;
    expect(supportedSentences(hindi, "I speak Hindi.")).toEqual([]);
  });

  it("says a language the job asks for when the CV names it", async () => {
    const person = {
      sections: [{ id: "k", type: "skills", order: 1, visible: true, content: { skills: [{ category: "Languages", skills: ["Malayalam", "Hindi"] }] } }] as ResumeSection[],
      job: { title: "Field Executive", company: "Acme", description: "Malayalam required." },
    } as Application;
    const { body } = await composeEmail(person, { useAi: false, opts: {} });
    expect(body).toContain("I speak Malayalam.");
    expect(body).not.toContain("Hindi");
  });

  it("drops summing up, missing skills and repeats", () => {
    expect(supportedSentences(teacher, "That work covered teaching accounts. I have not yet worked with online classes.")).toEqual([]);
    expect(supportedSentences(teacher, "I also have GSTR-1 experience listed on my CV.")).toEqual([]);
    expect(withoutSecondNaming(["I teach at St. Mary's Public School.", "At St. Mary's Public School, I taught GSTR-1 filing."])[1]).toBe("I taught GSTR-1 filing.");
    const first = "I taught GSTR-1 filing to 40 students.";
    expect(withoutRepeats([first, "I taught students GSTR-1 filing.", "I run a remedial batch on Saturdays."])).toEqual([first, "I run a remedial batch on Saturdays."]);
  });
});

describe("CV PDF", () => {
  it("renders a PDF that names the candidate and company", () => {
    const pdf = renderCvPdf(sections);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(cvFileName(sections, "Acme Labs")).toBe("Asha-Nair-Acme-Labs-CV.pdf");
  });

  it("keeps every word readable and passes the layout check", async () => {
    const text = await extractText(renderCvPdf(sections), "cv.pdf");
    for (const words of ["Asha Nair", "asha@example.test", "Web:", "React, JavaScript", "Bus Tracker", "Rs. 0."]) {
      expect(text).toContain(words);
    }
    expect(checkCv(sections)).toEqual({ pages: 1, problems: [] });
  });

  it("lays out a long CV over pages with nothing lost or stranded", () => {
    const jobs = Array.from({ length: 12 }, (_, i) => ({
      id: String(i), company: `Company ${i}`, role: `Engineer ${i}`, startDate: "Jan 2020", endDate: "Dec 2020", current: false,
      description: Array.from({ length: 4 }, (_, n) => `Built part ${i}-${n} of the billing system used by the finance team every day of the month.`),
    }));
    const long = [...sections, { id: "e", type: "experience", order: 4, visible: true, content: { experiences: jobs } }] as ResumeSection[];
    const check = checkCv(long);
    expect(check.pages).toBeGreaterThan(1);
    expect(check.problems.filter(p => !p.includes("pages long"))).toEqual([]);
  });

  it("keeps references, long links and dated blank entries on the page", async () => {
    const extra = [
      ...sections,
      { id: "e", type: "experience", order: 4, visible: true, content: { experiences: [{ id: "1", company: "", role: "", startDate: "2024", current: true, description: ["Built the admin screens."] }] } },
      { id: "r", type: "references", order: 5, visible: true, content: { references: [{ id: "1", name: "Ravi Menon", title: "Lead", company: "Acme", email: "ravi@example.test", phone: "", availableOnRequest: false }] } },
    ] as ResumeSection[];
    extra[0] = { ...extra[0], content: { header: { ...extra[0].content.header!, links: [{ label: "Portfolio", url: "https://example.test/" + "a".repeat(300) }] } } };
    const text = await extractText(renderCvPdf(extra), "cv.pdf");
    expect(text).toContain("Ravi Menon");
    expect(text).toContain("2024 - Present");
    expect(Math.max(...text.split("\n").map(line => line.length))).toBeLessThan(160);
  });

  it("spells out symbols and stops on letters it can't draw", () => {
    expect(printable("₹5 lakh – “great”")).toBe('Rs. 5 lakh - "great"');
    expect(() => printable("അനു")).toThrow(PdfError);
  });
});

describe("application email", () => {
  it("drops sentences claiming what the CV doesn't show", () => {
    const kept = supportedSentences(app, "I built a React app. I have 3 years of experience. I know Java well.");
    expect(kept).toEqual(["I built a React app."]);
  });

  it("greets a company by its everyday name", () => {
    expect(teamName("Xminds Infotech (P) Ltd")).toBe("Xminds Infotech");
    expect(teamName("Mozilor Technologies Pvt. Ltd.")).toBe("Mozilor Technologies");
    expect(teamName("Acme")).toBe("Acme");
  });

  it("falls back to plain facts without AI", async () => {
    const email = await composeEmail(app, { useAi: false, opts: {} });
    expect(email.source).toBe("template");
    expect(email.subject).toBe("Application for React Developer - Asha Nair");
    expect(email.body).toContain("I know React");
    expect(email.body).not.toContain("Java,");
    expect(email.body).toContain("Asha Nair\n90000 00000");
  });
});

describe("original CV files", () => {
  beforeEach(() => resetStoreForTests());

  it("keeps the upload unchanged, for its owner only", async () => {
    const file = await keepCvFile("a", "cv.pdf", "pdf", Buffer.from("original"));
    expect((await readCvFile("a", file.id))?.bytes.toString()).toBe("original");
    expect(await readCvFile("b", file.id)).toBeNull();
    for (let i = 0; i < MAX_CV_FILES + 2; i++) await keepCvFile("a", `${i}.pdf`, "pdf", Buffer.from(String(i)));
    expect(await listCvFiles("a")).toHaveLength(MAX_CV_FILES);
  });
});
