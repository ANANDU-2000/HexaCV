import type { ReactNode } from "react";
import { Link } from "wouter";
import { ArrowRight, type LucideIcon } from "lucide-react";
import { textLink } from "./styles";

export type Feature = {
  icon: LucideIcon;
  title: string;
  text: string;
  points: string[];
  link: { label: string; href: string };
  visual: ReactNode;
};

export default function FeatureCard({ icon: Icon, title, text, points, link, visual, wide }: Feature & { wide?: boolean }) {
  return (
    <article
      className={`group flex h-full flex-col rounded-3xl border border-border bg-card p-6 transition duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-[var(--shadow-card)] ${
        wide ? "lg:flex-row lg:items-center lg:gap-8 lg:p-8" : ""
      }`}
    >
      <div className={wide ? "lg:flex-1" : "flex-1"}>
        <Icon className="h-6 w-6 text-primary transition-transform duration-300 group-hover:scale-110" aria-hidden />
        <h3 className="mt-3 font-display text-xl font-semibold">{title}</h3>
        <p className="mt-2 text-sm text-muted-foreground">{text}</p>
        <ul className="mt-3 list-disc space-y-1 pl-4 text-sm marker:text-primary">
          {points.map(point => (
            <li key={point}>{point}</li>
          ))}
        </ul>
        <Link href={link.href} className={`mt-2 ${textLink}`}>
          {link.label} <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
      <div aria-hidden className={`rounded-2xl bg-muted p-4 text-sm ${wide ? "mt-4 lg:mt-0 lg:w-64 lg:shrink-0" : "mt-4"}`}>
        {visual}
      </div>
    </article>
  );
}
