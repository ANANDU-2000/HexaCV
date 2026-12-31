/**
 * The CV designs. Each one is a single column of real text in reading order, so
 * they differ in type, colour and spacing only. The PDF, the screen preview and
 * the Word file all read from here: a design listed below is one that downloads.
 */
export type CvSpacing = { margin: number; body: number; leading: number; gap: number };
export type CvFont = "helvetica" | "times";

export const CV_TEMPLATE_IDS = ["classic-ats-blue", "modern", "traditional", "compact"] as const;
export type CvTemplateId = (typeof CV_TEMPLATE_IDS)[number];

export type CvTemplate = {
  id: CvTemplateId;
  name: string;
  /** What it looks like and when it helps, in a sentence. */
  note: string;
  font: CvFont;
  /** The person's name. `lift` pulls the job title up under it. */
  title: { font: CvFont; size: number; lift: number };
  /** Name and contact details in the middle of the page. */
  centred: boolean;
  /** Job title and section headings. */
  accent: string;
  heading: { size: number; caps: boolean; rule: string | null };
  spacing: CvSpacing;
  /** Used when a few lines would otherwise spill onto one more page. */
  tight: CvSpacing;
};

export const CV_TEMPLATES: readonly CvTemplate[] = [
  {
    // The id is older than the design's colours. It is stored with every saved CV, so it stays.
    id: "classic-ats-blue",
    name: "Classic",
    note: "A serif name over plain text, with green headings.",
    font: "helvetica",
    title: { font: "times", size: 25, lift: 3 },
    centred: false,
    accent: "#175c4a",
    heading: { size: 9.4, caps: true, rule: "#cfdcd7" },
    spacing: { margin: 48, body: 9.8, leading: 1.4, gap: 11 },
    tight: { margin: 42, body: 9.5, leading: 1.32, gap: 8 },
  },
  {
    id: "modern",
    name: "Modern",
    note: "Larger navy headings and no lines between sections.",
    font: "helvetica",
    title: { font: "helvetica", size: 23, lift: 3 },
    centred: false,
    accent: "#1d3f72",
    heading: { size: 12.5, caps: false, rule: null },
    spacing: { margin: 50, body: 9.8, leading: 1.42, gap: 13 },
    tight: { margin: 44, body: 9.5, leading: 1.33, gap: 9 },
  },
  {
    id: "traditional",
    name: "Traditional",
    note: "Serif throughout in black, with your name in the middle.",
    font: "times",
    title: { font: "times", size: 22, lift: 1 },
    centred: true,
    accent: "#1c1f24",
    heading: { size: 10.6, caps: true, rule: "#1c1f24" },
    spacing: { margin: 52, body: 10.8, leading: 1.32, gap: 11 },
    tight: { margin: 46, body: 10.4, leading: 1.25, gap: 8 },
  },
  {
    id: "compact",
    name: "Compact",
    note: "Smaller type and margins, to fit more on each page.",
    font: "helvetica",
    title: { font: "helvetica", size: 18, lift: 0 },
    centred: false,
    accent: "#1c1f24",
    heading: { size: 9.6, caps: false, rule: "#c9ced4" },
    spacing: { margin: 38, body: 9.1, leading: 1.3, gap: 7 },
    tight: { margin: 34, body: 8.9, leading: 1.24, gap: 5 },
  },
];

export const DEFAULT_TEMPLATE_ID: CvTemplateId = "classic-ats-blue";

/** The design for a saved id. One we don't know is drawn as the default. */
export const templateOf = (id: string | null | undefined): CvTemplate =>
  CV_TEMPLATES.find(template => template.id === id) ?? CV_TEMPLATES[0];
