/** Factual competitor comparison page (/vs/*), prerendered for SEO. */
import { useEffect } from "react";
import { Link } from "wouter";
import LandingFaq from "@/components/landing/LandingFaq";
import { COMPARISONS, type ComparisonPageData } from "@/lib/comparisons";
import SiteFooter from "@/shared/layout/SiteFooter";
import SiteHeader from "@/shared/layout/SiteHeader";
import { Button } from "@/shared/ui/button";

export default function ComparisonPage({ page }: { page: ComparisonPageData }) {
  useEffect(() => {
    document.title = page.title;
    window.scrollTo(0, 0);
  }, [page]);

  const others = COMPARISONS.filter(c => c.slug !== page.slug);

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-4xl flex-1 px-4 pb-16 pt-6 sm:px-8">
        <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
          <Link href="/" className="inline-flex min-h-11 items-center text-muted-foreground no-underline hover:text-foreground">
            Home
          </Link>
          <span aria-hidden="true" className="px-2">/</span>
          <span aria-current="page">{page.competitorName}</span>
        </nav>

        <h1 className="mt-4 font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
          {page.heading}
        </h1>
        <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{page.intro}</p>
        <p className="mt-2 text-xs text-muted-foreground">
          Publicly listed details checked on {page.checkedDate}. Always confirm current prices and terms directly on{" "}
          <a href={page.competitorUrl} target="_blank" rel="noopener noreferrer" className="underline">
            {page.competitorName}
          </a>
          .
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild variant="accent" className="h-12 px-6 text-base">
            <Link href="/onboarding">Start free with my CV</Link>
          </Button>
          <Button asChild variant="outline" className="h-12 px-6 text-base">
            <Link href="/pricing">See HexaCV pricing</Link>
          </Button>
        </div>

        {/* Desktop hairline table */}
        <div className="mt-10 hidden overflow-hidden rounded-2xl border border-border bg-card sm:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-border bg-muted/50">
              <tr>
                <th className="p-4 font-semibold text-foreground">Category</th>
                <th className="p-4 font-semibold text-primary">HexaCV</th>
                <th className="p-4 font-semibold text-foreground">{page.competitorName}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {page.rows.map(row => (
                <tr key={row.feature}>
                  <th scope="row" className="p-4 align-top font-medium text-foreground">{row.feature}</th>
                  <td className="p-4 align-top text-foreground">{row.hexacv}</td>
                  <td className="p-4 align-top text-muted-foreground">{row.competitor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile stacked rows */}
        <div className="mt-8 space-y-3 sm:hidden">
          {page.rows.map(row => (
            <div key={row.feature} className="rounded-xl border border-border bg-card p-4 text-sm">
              <p className="font-semibold text-foreground">{row.feature}</p>
              <dl className="mt-2 space-y-2">
                <div>
                  <dt className="text-xs font-semibold text-primary">HexaCV</dt>
                  <dd className="text-foreground">{row.hexacv}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-muted-foreground">{page.competitorName}</dt>
                  <dd className="text-muted-foreground">{row.competitor}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>

        <section className="mt-10 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-display text-lg font-semibold">When to choose HexaCV</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-foreground">
              {page.chooseHexacv.map(item => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-display text-lg font-semibold">When to choose {page.competitorName}</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
              {page.chooseCompetitor.map(item => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mt-10">
          <h2 className="mb-4 font-display text-2xl">Questions</h2>
          <LandingFaq items={page.faq} />
        </section>

        <nav aria-label="More comparisons" className="mt-10">
          <h2 className="font-display text-xl">More comparisons</h2>
          <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-card">
            {others.map(item => (
              <li key={item.slug}>
                <Link href={item.path} className="flex min-h-12 items-center px-4 font-medium text-foreground no-underline hover:underline">
                  HexaCV vs {item.competitorName}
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
