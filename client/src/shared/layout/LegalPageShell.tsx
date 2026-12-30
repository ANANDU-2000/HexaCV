import { useEffect, useRef, useState, type ReactNode } from "react";
import SiteHeader from "@/shared/layout/SiteHeader";
import SiteFooter from "@/shared/layout/SiteFooter";

type Props = {
  title?: string;
  /** Lists the page's own headings beside the text on wide screens. */
  contents?: boolean;
  children: ReactNode;
};

/** Chrome for text pages: site header, a reading column, and the shared footer. */
export default function LegalPageShell({ title, contents, children }: Props) {
  const text = useRef<HTMLDivElement>(null);
  const [headings, setHeadings] = useState<{ id: string; label: string }[]>([]);
  useEffect(() => {
    if (title) document.title = `${title} | HexaCV`;
    if (!contents || !text.current) return;
    setHeadings(
      Array.from(text.current.querySelectorAll("h2")).map((h2, i) => {
        h2.id ||= `clause-${i + 1}`;
        h2.tabIndex = -1;
        h2.classList.add("scroll-mt-24");
        return { id: h2.id, label: h2.textContent ?? "" };
      })
    );
  }, [title, contents]);
  return (
    <div className="flex min-h-screen w-full flex-col bg-background font-sans text-foreground">
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-[1264px] flex-1 px-4 pb-20 pt-10 sm:px-8 md:pt-16">
        {title && <h1 className="type-section">{title}</h1>}
        <div className={contents ? "gap-x-16 lg:grid lg:grid-cols-[17rem_minmax(0,45rem)]" : "max-w-[45rem]"}>
          {contents && (
            <nav aria-label="On this page" className="hidden lg:block">
              <ul className="sticky top-24 mt-8 list-none border-t border-border">
                {headings.map(({ id, label }) => (
                  <li key={id}>
                    <a
                      href={`#${id}`}
                      onClick={() => document.getElementById(id)?.focus({ preventScroll: true })}
                      className="flex min-h-11 items-center border-b border-border py-2 text-sm text-muted-foreground no-underline hover:text-foreground"
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          <div ref={text} className="min-w-0">{children}</div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
