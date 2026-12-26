import { beforeEach, describe, expect, it } from "vitest";
import type { Application } from "@shared/applications";
import type { ResumeSection } from "@shared/types";
import { composeEmail, supportedSentences } from "./applications/email";
import { keepCvFile, listCvFiles, MAX_CV_FILES, readCvFile } from "./cv/originals";
import { PdfError, cvFileName, printable, renderCvPdf } from "./cv/pdf";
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

describe("CV PDF", () => {
  it("renders a PDF that names the candidate and company", () => {
    const pdf = renderCvPdf(sections);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(cvFileName(sections, "Acme Labs")).toBe("Asha-Nair-Acme-Labs-CV.pdf");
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

  it("falls back to plain facts without AI", async () => {
    const email = await composeEmail(app, { useAi: false, opts: {} });
    expect(email.source).toBe("template");
    expect(email.subject).toBe("Application for React Developer - Asha Nair");
    expect(email.body).toContain("My CV shows React");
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
