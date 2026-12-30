import type { ReactNode } from "react";

export type LegalSection = { id?: string; title: string; body: ReactNode };

export default function LegalSections({ updated, intro, sections }: { updated: string; intro: ReactNode; sections: LegalSection[] }) {
  return (
    <div className="mt-8 flex flex-col gap-10 text-foreground">
      <div>
        <p className="text-sm text-muted-foreground">Last updated {updated}</p>
        <div className="mt-3 text-base leading-relaxed">{intro}</div>
      </div>
      {sections.map((section, i) => (
        <section key={section.title} id={section.id}>
          <h2 className="type-title outline-none">
            {i + 1}. {section.title}
          </h2>
          <div className="mt-2 space-y-3 text-base leading-relaxed text-muted-foreground [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
            {section.body}
          </div>
        </section>
      ))}
    </div>
  );
}
