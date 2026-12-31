/** Every CV design is held to the same checks: all the writing, in order, on the page, as real text. */
import { createRequire } from "node:module";
import { beforeEach, describe, expect, it } from "vitest";
import { checkLayout } from "@shared/cvCheck";
import { layoutCv, UnprintableError } from "@shared/cvPdf";
import { CV_TEMPLATES, DEFAULT_TEMPLATE_ID, templateOf } from "@shared/cvTemplates";
import type { ResumeSection } from "@shared/types";
import type { TrpcContext } from "./_core/context";
import { renderCvPdf } from "./cv/pdf";
import { appRouter } from "./routers";
import { resetStoreForTests } from "./store";

const section = (type: ResumeSection["type"], order: number, content: ResumeSection["content"]): ResumeSection => ({
  id: type,
  type,
  title: type,
  order,
  visible: true,
  content,
});

const cv = (jobs = 3, bullets = 4, extra = ""): ResumeSection[] => [
  section("header", 1, {
    header: {
      name: `Asha Example${extra}`,
      jobTitle: "Frontend developer",
      email: "asha@example.com",
      phone: "+91 90000 00000",
      location: "Bengaluru, India",
      links: [{ label: "Site", url: "https://asha.example.com" }],
    } as never,
  }),
  section("summary", 2, { summary: "Builds booking pages in React and writes the SQL behind them. ".repeat(3).trim() }),
  section("skills", 3, { skills: [{ id: "s", category: "Languages", skills: ["JavaScript", "TypeScript", "SQL"] }] as never }),
  section("experience", 4, {
    experiences: Array.from({ length: jobs }, (_, job) => ({
      id: `${job}`,
      company: `Company ${job}`,
      role: `Role ${job}`,
      startDate: "Jan 2020",
      endDate: "Jan 2021",
      current: false,
      description: Array.from({ length: bullets }, (_, i) => `Bullet ${job}-${i} ${"that runs on to a second line of the page ".repeat(3).trim()}`),
    })),
  }),
  section("projects", 5, { projects: [{ id: "p", name: "Seat map", description: "Drew the seats.\nMade them keyboard friendly.", technologies: ["SVG"], link: "https://seat.example.com" }] as never }),
  section("education", 6, { educations: [{ id: "e", degree: "BTech", field: "Computer science", institution: "Example College", graduationDate: "2019", gpa: "8.1" }] as never }),
];

describe("CV designs", () => {
  it("lists more than one, each with its own id and name", () => {
    expect(CV_TEMPLATES.length).toBeGreaterThan(1);
    expect(new Set(CV_TEMPLATES.map(t => t.id)).size).toBe(CV_TEMPLATES.length);
    expect(new Set(CV_TEMPLATES.map(t => t.name)).size).toBe(CV_TEMPLATES.length);
  });

  it("uses the first design for an id it doesn't know", () => {
    expect(templateOf("something-old").id).toBe(DEFAULT_TEMPLATE_ID);
    expect(templateOf(undefined).id).toBe(DEFAULT_TEMPLATE_ID);
    const plain = layoutCv(cv());
    expect(layoutCv(cv(), "something-old").items).toEqual(plain.items);
  });

  it("draws each design differently", () => {
    const looks = CV_TEMPLATES.map(t => JSON.stringify(layoutCv(cv(), t.id).items));
    expect(new Set(looks).size).toBe(CV_TEMPLATES.length);
  });

  describe.each(CV_TEMPLATES.map(t => [t.name, t.id] as const))("%s", (_name, id) => {
    it.each([
      [1, 1],
      [3, 4],
      [6, 5],
      [9, 4],
    ])("passes the page checks with %i jobs of %i points", (jobs, bullets) => {
      const sections = cv(jobs, bullets);
      const { problems } = checkLayout(sections, layoutCv(sections, id));
      expect(problems.filter(p => !/pages long/.test(p))).toEqual([]);
    });

    it("keeps a job title with its company and first point, wherever the page breaks", () => {
      for (let bullets = 1; bullets <= 14; bullets++) {
        const { items } = layoutCv(cv(5, bullets), id);
        for (let job = 0; job < 5; job++) {
          const page = (text: string) => items.find(item => item.text.startsWith(text))!.page;
          expect(page(`Company ${job}`), `${bullets} points, job ${job}`).toBe(page(`Role ${job}`));
          expect(page(`Bullet ${job}-0`), `${bullets} points, job ${job}`).toBe(page(`Role ${job}`));
        }
      }
    });

    it("keeps the words in reading order", () => {
      const words = layoutCv(cv(), id).items.map(item => item.text);
      const at = (text: string) => words.findIndex(w => w.toLowerCase().startsWith(text.toLowerCase()));
      const order = ["Asha Example", "Frontend developer", "Summary", "Skills", "Role 0", "Company 0", "Role 1", "Seat map", "BTech"].map(at);
      expect(order).not.toContain(-1);
      expect(order).toEqual([...order].sort((a, b) => a - b));
    });

    it("stays readable, on dark enough ink", () => {
      const channel = (hex: string) => {
        const v = parseInt(hex, 16) / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
      for (const item of layoutCv(cv(), id).items) {
        expect(item.size).toBeGreaterThanOrEqual(8);
        const [r, g, b] = [1, 3, 5].map(i => channel(item.color.slice(i, i + 2)));
        expect(1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05), item.text).toBeGreaterThanOrEqual(4.5);
      }
    });

    it("downloads as a PDF whose text can be read back", () => {
      const pdf = renderCvPdf(cv(), id).toString("latin1");
      expect(pdf.startsWith("%PDF-")).toBe(true);
      expect(pdf).toContain("(Role 0) Tj");
      expect(pdf).toContain("(asha@example.com) Tj");
    });

    it("refuses letters it can't draw", () => {
      expect(() => layoutCv(cv(1, 1, " आशा"), id)).toThrow(UnprintableError);
    });
  });
});

describe("saving a design", () => {
  const me = () =>
    appRouter.createCaller({ user: { id: "me", role: "user", name: "Me", email: "me@example.test" }, req: {}, res: {} } as unknown as TrpcContext);
  const content = JSON.stringify({ sections: cv(1, 1) });
  beforeEach(() => resetStoreForTests());

  it("saves any listed design and refuses one that doesn't exist", async () => {
    for (const { id } of CV_TEMPLATES) {
      expect((await me().resume.create({ title: "CV", templateId: id, content })).templateId).toBe(id);
    }
    await expect(me().resume.create({ title: "CV", templateId: "made-up" as never, content })).rejects.toThrow();
  });

  it("changes the design alone, without touching the words or adding a version", async () => {
    const made = await me().resume.create({ title: "CV", templateId: "classic-ats-blue", content });
    const changed = await me().resume.update({ id: made.id, templateId: "compact" });
    expect(changed).toMatchObject({ templateId: "compact", content, title: "CV" });
    expect(await me().resume.getHistory({ resumeId: made.id })).toEqual([]);
    expect((await me().resume.duplicate({ id: made.id, title: "Copy" })).templateId).toBe("compact");
  });
});

describe("Word files", () => {
  it.each(CV_TEMPLATES.map(t => [t.name, t] as const))("follow the %s design", async (_name, template) => {
    const { Packer } = await import("docx");
    // mammoth, which reads uploaded Word files, brings the zip reader.
    const JSZip = createRequire(createRequire(import.meta.url).resolve("mammoth"))("jszip");
    const { resumeDocument } = await import("../client/src/lib/docxExport");
    const zip = await JSZip.loadAsync(await Packer.toBuffer(resumeDocument(cv(), template.id)));
    const styles = await zip.file("word/styles.xml")!.async("string");
    expect(styles).toContain(template.accent.slice(1));
    expect(styles).toContain(template.font === "times" ? "Times New Roman" : "Arial");
    const words = (await zip.file("word/document.xml")!.async("string")).replace(/<[^>]+>/g, " ");
    for (const text of ["Asha Example", "Role 0", "Example College"]) expect(words).toContain(text);
  });
});
