import { describe, expect, it } from "vitest";
import { jsPDF } from "jspdf";
import { extractText } from "./fileParser";

describe("reading a PDF", () => {
  it("gets the text out of a real file", async () => {
    const pdf = new jsPDF();
    pdf.text("Asha Rao, Python developer, Pune", 20, 20);
    const text = await extractText(Buffer.from(pdf.output("arraybuffer")), "cv.pdf");
    expect(text).toContain("Python developer");
  });
});
