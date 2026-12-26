/** The CV designs a person can choose. All are one column with real text, which applicant systems can read. */

export type CvDesign = {
  id: string;
  name: string;
  description: string;
  font: "helvetica" | "times";
  /** Headings, rules and the line under the name. */
  accent: string;
  /** Whether the name and contact details are centred. */
  center: boolean;
  /** How a section heading is marked. */
  marker: "rule" | "bar";
  margin: number;
  /** Point sizes. */
  nameSize: number;
  headingSize: number;
  bodySize: number;
  lineHeight: number;
  sectionGap: number;
};

export const CV_DESIGNS: CvDesign[] = [
  {
    id: "ledger",
    name: "Ledger",
    description: "Clean, green headings",
    font: "helvetica",
    accent: "#175c4a",
    center: false,
    marker: "rule",
    margin: 46,
    nameSize: 23,
    headingSize: 10.5,
    bodySize: 9.8,
    lineHeight: 1.36,
    sectionGap: 9,
  },
  {
    id: "executive",
    name: "Executive",
    description: "Serif, centred, black",
    font: "times",
    accent: "#1a1a1a",
    center: true,
    marker: "rule",
    margin: 46,
    nameSize: 23,
    headingSize: 11.2,
    bodySize: 10.2,
    lineHeight: 1.22,
    sectionGap: 7,
  },
  {
    id: "modern",
    name: "Modern",
    description: "Large name, blue marks",
    font: "helvetica",
    accent: "#1e40af",
    center: false,
    marker: "bar",
    margin: 46,
    nameSize: 27,
    headingSize: 11,
    bodySize: 9.8,
    lineHeight: 1.38,
    sectionGap: 11,
  },
  {
    id: "compact",
    name: "Compact",
    description: "Fits more on a page",
    font: "helvetica",
    accent: "#334155",
    center: false,
    marker: "rule",
    margin: 34,
    nameSize: 18,
    headingSize: 9.6,
    bodySize: 8.9,
    lineHeight: 1.26,
    sectionGap: 5,
  },
];

export const DEFAULT_CV_DESIGN = "ledger";

/** The chosen design, or the default when the id is unknown or missing. */
export const cvDesign = (id?: string | null): CvDesign => CV_DESIGNS.find(d => d.id === id) ?? CV_DESIGNS[0];
