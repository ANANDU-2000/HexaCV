import { Link, useParams } from "wouter";
import { Button } from "@/shared/ui/button";
import NotFound from "@/pages/NotFound";
import { getResumeExample } from "@/lib/resumeExamples";
import SiteHeader from "@/shared/layout/SiteHeader";
import SiteFooter from "@/shared/layout/SiteFooter";

export default function ResumeExampleLanding() {
  const params = useParams<{ country: string; role: string }>();
  const example = getResumeExample(params.country ?? "", params.role ?? "");

  if (!example) {
    return <NotFound />;
  }

  const { job, countryName, atsNotes, exampleBullets, builderHref } = example;

  return (
    <div className="flex min-h-screen w-full flex-col bg-background font-sans text-foreground">
      <SiteHeader variant="scroll-blur" />

      <main id="main" className="mx-auto w-full max-w-[1264px] flex-1 px-4 pb-20 pt-10 sm:px-8 md:pt-16">
        <h1 className="type-section max-w-[20ch]">
          {job.title} resume for {countryName}
        </h1>
        <p className="type-lead mt-5 max-w-[42rem]">
          How a {job.title} CV can read when it is written for {countryName}. The lines are examples, not a real person's
          record.
        </p>
        <Button asChild size="lg" className="mt-7 w-full sm:w-auto">
          <Link href={builderHref}>Build one like this</Link>
        </Button>

        <div className="mt-14 grid items-start gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <section aria-labelledby="lines-title" className="rounded-2xl bg-muted p-4 sm:p-8">
            {/* Set like the experience section of a CV sheet. */}
            <div className="bg-card p-6 shadow-paper sm:p-10">
              <h2 id="lines-title" className="border-b border-foreground pb-2 text-xl font-semibold tracking-tight">Experience</h2>
              <p className="mt-4 font-semibold">{job.title}</p>
              <p className="text-sm text-muted-foreground">Example company, {countryName}</p>
              <ul className="mt-3 list-disc space-y-3 pl-5 text-base leading-relaxed">
                {exampleBullets.map(bullet => <li key={bullet}>{bullet}</li>)}
              </ul>
            </div>
          </section>
          <section aria-labelledby="notes-title">
            <h2 id="notes-title" className="text-2xl font-semibold tracking-tight">Layout notes for {countryName}</h2>
            <ul className="mt-5 list-none divide-y divide-border border-y border-border">
              {atsNotes.map(note => (
                <li key={note} className="py-4 text-base leading-relaxed text-muted-foreground">{note}</li>
              ))}
            </ul>
            <p className="mt-5 text-sm text-muted-foreground">
              Your own lines stay tied to what you did. HexaCV improves the wording and does not add numbers.
            </p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
