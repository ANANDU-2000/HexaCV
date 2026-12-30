/** One search landing page, rendered from its entry in lib/marketing. */
import { useEffect } from "react";
import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import GroundingProof from "@/components/landing/GroundingProof";
import LandingFaq from "@/components/landing/LandingFaq";
import OutputPreviewRow from "@/components/landing/OutputPreviewRow";
import ResumeStart from "@/components/landing/ResumeStart";
import { getLoginUrl } from "@/const";
import { seoPage, type SeoPage as Page } from "@/lib/marketing";
import SiteFooter from "@/shared/layout/SiteFooter";
import SiteHeader from "@/shared/layout/SiteHeader";
import { Button } from "@/shared/ui/button";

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
      <main id="main" className="mx-auto w-full max-w-[50rem] flex-1 px-4 pb-20 pt-6 sm:px-8 md:pt-10">
        <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
          <Link href="/" className="-ml-2 inline-flex min-h-11 min-w-11 items-center px-2 text-muted-foreground no-underline hover:text-foreground">
            Home
          </Link>
          <span aria-hidden="true" className="px-2">/</span>
          <span aria-current="page">{page.name}</span>
        </nav>

        <h1 className="mt-4 type-section">{page.heading}</h1>
        <p className="type-lead mt-5">{page.intro}</p>
        <Button asChild variant="accent" className="mt-7 h-12 w-full px-6 text-base sm:w-auto md:h-12 md:text-base">
          {signInFirst ? <a href={getLoginUrl(cta.href)}>{cta.label}</a> : <Link href={cta.href}>{cta.label}</Link>}
        </Button>
        {signInFirst && <p className="mt-2 text-sm text-muted-foreground">Needs a free account.</p>}

        {page.sections.map(block => (
          <section key={block.heading} className="mt-14">
            <h2 className="text-2xl font-semibold tracking-tight">{block.heading}</h2>
            {block.text?.map(paragraph => (
              <p key={paragraph} className="mt-3 leading-relaxed">
                {paragraph}
              </p>
            ))}
            {block.points && (
              <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed">
                {block.points.map(point => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            )}
          </section>
        ))}

        {page.extra && (
          <section className="mt-14">
            <h2 className="mb-4 text-2xl font-semibold tracking-tight">Start with your own CV</h2>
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
          <h2 className="mb-4 text-2xl font-semibold tracking-tight">Questions</h2>
          <LandingFaq items={page.faq} />
        </section>

        <nav aria-label="Related pages" className="mt-14">
          <h2 className="text-2xl font-semibold tracking-tight">Read next</h2>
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
      </main>
      <SiteFooter />
    </div>
  );
}
