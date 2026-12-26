/** What the product does, in place of testimonials or numbers we don't have. */
import { Briefcase, ClipboardList, FileText, MessageCircle, Mic } from "lucide-react";
import { wrap } from "./styles";

const CAPABILITIES = [
  { icon: FileText, label: "Resume building" },
  { icon: MessageCircle, label: "AI career assistance" },
  { icon: Briefcase, label: "Job discovery" },
  { icon: Mic, label: "Interview preparation" },
  { icon: ClipboardList, label: "Application management" },
];

export default function TrustSection() {
  return (
    <section aria-label="What HexaCV covers" className="border-y border-border bg-card">
      <ul className={`${wrap} flex list-none flex-wrap justify-center gap-x-9 gap-y-3 py-6 lg:justify-between`}>
        {CAPABILITIES.map(({ icon: Icon, label }) => (
          <li key={label} className="flex items-center gap-2 text-sm font-semibold">
            <Icon className="h-4 w-4 text-primary" aria-hidden />
            {label}
          </li>
        ))}
      </ul>
    </section>
  );
}
