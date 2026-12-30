import ResumePreview from "@/components/ResumePreview";
import { PREVIEW_PAGE_WIDTH, SAMPLES } from "@/lib/sampleResumes";

export default function OutputPreviewRow() {
  return (
    <section aria-labelledby="output-title" className="pt-14">
      <h2 id="output-title" className="text-2xl font-semibold tracking-tight">What you download</h2>
      <p className="mt-3 text-muted-foreground">
        Drawn by the templates you export from, with sample content. Yours uses your own experience.
      </p>
      <div className="mt-6 grid gap-6 rounded-xl bg-muted p-4 sm:grid-cols-2 sm:p-6">
        {SAMPLES.map(({ label, resume }) => (
          <figure key={resume.id} className="m-0 min-w-0">
            <div className="relative aspect-[4/5] w-full overflow-hidden bg-card shadow-paper [container-type:inline-size]">
              <div
                className="pointer-events-none absolute left-0 top-0 origin-top-left"
                style={{ width: PREVIEW_PAGE_WIDTH, transform: `scale(calc(100cqw / ${PREVIEW_PAGE_WIDTH}px))` }}
                aria-hidden
              >
                <ResumePreview resume={resume} templateId={resume.templateId} zoom={100} sample />
              </div>
            </div>
            <figcaption className="mt-3 text-sm text-muted-foreground">{label}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
