/** One search landing page, rendered from its entry in lib/marketing. */
import { useEffect, type ReactNode } from "react";
import { Check } from "lucide-react";
import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import GroundingProof from "@/components/landing/GroundingProof";
import NightRun from "@/components/landing/NightRun";
import LandingFaq from "@/components/landing/LandingFaq";
import OutputPreviewRow from "@/components/landing/OutputPreviewRow";
import ResumeStart from "@/components/landing/ResumeStart";
import { getLoginUrl } from "@/const";
import { seoPage, type SeoPage as Page } from "@/lib/marketing";
import { EvidenceDemo, MatchDemo, TailorDemo, TrackerDemo } from "@/components/landing/demos";
import { wrap } from "@/components/landing/styles";
import SiteFooter from "@/shared/layout/SiteFooter";
import SiteHeader from "@/shared/layout/SiteHeader";
import { Button } from "@/shared/ui/button";

/** The piece of the product each page is about. */
const DEMO: Record<string, ReactNode> = {
  "/auto-apply-jobs": <NightRun />,
  "/guides/not-getting-interview-calls": <MatchDemo />,
  "/ai-resume-builder": <TailorDemo />,
  "/resume-tailoring": <TailorDemo />,
  "/software-engineer-resume": <TailorDemo />,
  "/cover-letter-generator": <EvidenceDemo />,
  "/job-application-tracker": <TrackerDemo />,
  "/guides/remote-jobs-india": <MatchDemo />,
};

export default function SeoPage({ page }: { page: Page }) {
  const { isAuthenticated } = useAuth();
  useEffect(() => {
    document.title = page.title;
    window.scrollTo(0, 0);
  }, [page]);

  const { cta } = page;
  const signInFirst = cta.needsAccount && !isAuthenticated;

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
      <SiteHeader />
      <main id="main" className="flex-1">
        <div className="bg-gradient-to-b from-highlight-wash to-background">
          <div className={`${wrap} pb-14 pt-4 md:pb-20`}>
            <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
              <Link href="/" className="-ml-2 inline-flex min-h-11 min-w-11 items-center px-2 text-muted-foreground no-underline hover:text-foreground">
                Home
              </Link>
              <span aria-hidden="true" className="pr-2">/</span>
              <span aria-current="page">{page.name}</span>
            </nav>
            <div className="mt-6 grid items-center gap-x-16 gap-y-10 md:mt-10 lg:grid-cols-2">
              <div>
                <h1 className="text-[2.25rem] font-bold leading-[1.06] tracking-[-0.035em] text-balance md:text-[3.25rem]">{page.heading}</h1>
                <p className="type-lead mt-5 max-w-[52ch]">{page.intro}</p>
                <Button asChild size="lg" className="mt-7 w-full sm:w-auto">
                  {signInFirst ? <a href={getLoginUrl(cta.href)}>{cta.label}</a> : <Link href={cta.href}>{cta.label}</Link>}
                </Button>
                {signInFirst && <p className="mt-2 text-sm text-muted-foreground">Needs a free account.</p>}
              </div>
              <figure className="m-0 rounded-3xl bg-primary-soft p-3 sm:p-8">
                <div className="rounded-2xl border border-border bg-card p-5 shadow-float sm:p-6">{DEMO[page.path] ?? <EvidenceDemo />}</div>
                <figcaption className="mt-3 text-center text-[13px] text-muted-foreground">{page.path === "/auto-apply-jobs" ? "Example data. Interviews are not guaranteed." : "The app's own interface, with example data"}</figcaption>
              </figure>
            </div>
          </div>
        </div>

        <div className={wrap}>
          {page.sections.map(block => (
            <section key={block.heading} className="grid gap-x-16 gap-y-4 border-t border-border py-10 md:py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
              <h2 className="text-2xl font-bold leading-tight tracking-tight text-balance md:text-[1.75rem]">{block.heading}</h2>
              <div className="max-w-[68ch] space-y-4 text-base leading-relaxed md:text-lg">
                {block.text?.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
                {block.points && (
                  <ul className="list-none space-y-3">
                    {block.points.map(point => (
                      <li key={point} className="flex items-start gap-3">
                        <Check className="mt-1.5 size-4 shrink-0 text-primary" strokeWidth={2.5} aria-hidden />
                        {point}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          ))}
        </div>

        <div className="mx-auto w-full max-w-[56rem] px-4 pb-20 sm:px-8">
        {page.extra && (
          <section className="mt-14">
            <h2 className="mb-4 text-2xl font-bold tracking-tight">Start with your own CV</h2>
            <ResumeStart />
          </section>
        )}
        {page.extra === "start-and-samples" && (
          <div className="mt-14">
            <GroundingProof />
            <OutputPreviewRow />
          </div>
        )}

        <section className="mt-14">
          <h2 className="mb-4 text-2xl font-bold tracking-tight">Questions</h2>
          <LandingFaq items={page.faq} />
        </section>

        <nav aria-label="Related pages" className="mt-14">
          <h2 className="text-2xl font-bold tracking-tight">Read next</h2>
          <ul className="mt-3 list-none divide-y divide-border border-y border-border">
            {page.related.map(path => (
              <li key={path}>
                <Link href={path} className="flex min-h-12 items-center font-medium text-foreground no-underline hover:underline">
                  {seoPage(path)?.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
