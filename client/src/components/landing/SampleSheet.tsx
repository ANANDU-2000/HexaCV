import ResumePreview from "@/components/ResumePreview";
import { PREVIEW_PAGE_WIDTH, SAMPLES } from "@/lib/sampleResumes";

/** The top of a real CV sheet, drawn by the template engine used for exports. */
export default function SampleSheet() {
  const { resume } = SAMPLES[0];
  return (
    <div className="h-[27rem] overflow-hidden bg-muted px-4 pt-5 md:h-full md:pt-7">
      <div className="relative mx-auto h-full w-full max-w-[33rem] overflow-hidden bg-card shadow-paper [container-type:inline-size]">
        <div
          className="pointer-events-none absolute left-0 top-0 origin-top-left"
          style={{ width: PREVIEW_PAGE_WIDTH, transform: `scale(calc(100cqw / ${PREVIEW_PAGE_WIDTH}px))` }}
          aria-hidden
        >
          <ResumePreview resume={resume} templateId={resume.templateId} zoom={100} sample />
        </div>
        <p className="sr-only">An example CV, laid out by the same templates your own CV is exported with.</p>
      </div>
    </div>
  );
}
