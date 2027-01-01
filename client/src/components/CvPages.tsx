/**
 * The CV on screen, drawn from the same layout as the PDF, so what is shown is
 * what downloads. Sharp on any screen, including phones.
 */
import { PAGE, type CvLayout, type CvMark, type CvTextItem } from "@shared/cvPdf";
import type { MouseEvent } from "react";

const FAMILY = {
  helvetica: "Helvetica, Arial, 'Liberation Sans', sans-serif",
  times: "'Times New Roman', Times, 'Liberation Serif', serif",
};

function Text({ item }: { item: CvTextItem | Extract<CvMark, { kind: "text" }> }) {
  return (
    <text
      x={item.x}
      y={item.y}
      fontSize={item.size}
      fontFamily={FAMILY[item.font]}
      fontWeight={item.weight === "bold" ? 700 : 400}
      fontStyle={item.weight === "italic" ? "italic" : "normal"}
      fill={item.color}
      letterSpacing={item.charSpace}
      // Holds each line to the PDF's width, whatever font this device substitutes.
      textLength={item.width || undefined}
      lengthAdjust="spacingAndGlyphs"
      style={{ whiteSpace: "pre" }}
    >
      {item.text}
    </text>
  );
}

const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9\u00c0-\uffff]+/g, " ").trim();

type Props = {
  layout: CvLayout;
  /** Lines written for this job, shown on green. */
  fresh?: string[];
  only?: number;
  /** Leaves links out, for a small picture of the page inside a button. */
  flat?: boolean;
  /** Called with the heading of the part that was clicked, or null for the top of the CV. */
  onSelect?: (heading: string | null) => void;
};

export default function CvPages({ layout, only, flat, onSelect, fresh = [] }: Props) {
  const written = fresh.map(line => ` ${plain(line)} `);
  // A line of the page is part of a longer sentence; a few words could stand anywhere.
  const isFresh = (text: string) => written.some(line => line === ` ${plain(text)} ` || (plain(text).length > 24 && line.includes(` ${plain(text)} `)));
  const pages = layout.doc.getNumberOfPages();
  const select = (page: number, event: MouseEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const y = ((event.clientY - box.top) / box.height) * PAGE.height;
    // The part clicked starts at the last heading above the click, on this page or an earlier one.
    const above = layout.items.filter(i => i.heading && (i.page < page || (i.page === page && i.y - i.size <= y)));
    onSelect?.(above.at(-1)?.text ?? null);
  };
  return (
    <div className="flex flex-col gap-4">
      {(only ? [only] : Array.from({ length: pages }, (_, i) => i + 1)).map(page => (
        <svg
          key={page}
          viewBox={`0 0 ${PAGE.width} ${PAGE.height}`}
          className={`h-auto w-full bg-white shadow-paper${onSelect ? " cursor-pointer" : ""}`}
          onClick={onSelect && (event => select(page, event))}
          role="group"
          aria-label={`Page ${page} of ${pages}`}
        >
          {layout.marks
            .filter(mark => mark.page === page)
            .map((mark, i) =>
              mark.kind === "rule" ? (
                <line key={i} x1={mark.x} x2={mark.x + mark.width} y1={mark.y} y2={mark.y} stroke={mark.color} strokeWidth={0.8} />
              ) : (
                <Text key={i} item={mark} />
              )
            )}
          {written.length > 0 && layout.items.filter(item => item.page === page && isFresh(item.text)).map((item, i) => (
            <rect key={`new-${i}`} className="cv-fresh" x={item.x - 2} y={item.y - item.size} width={item.width + 4} height={item.size * 1.3} rx={2} fill="#bff0d0" />
          ))}
          {layout.items
            .filter(item => item.page === page)
            .map((item, i) =>
              item.url && !flat ? (
                <a key={i} href={item.url} target="_blank" rel="noopener noreferrer">
                  <Text item={item} />
                </a>
              ) : (
                <Text key={i} item={item} />
              )
            )}
        </svg>
      ))}
    </div>
  );
}
