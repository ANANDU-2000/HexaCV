/** The two kinds of job post, and what HexaCV does with each. Says plainly which one works today. */
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { EmailArt, FormArt } from "./Characters";
import { block } from "./styles";

function Way({ tag, title, className, art, children, points }: {
  tag: string;
  title: string;
  className: string;
  art: ReactNode;
  children: ReactNode;
  points: [string, string][];
}) {
  return (
    <section aria-label={title} className={cn("flex flex-col rounded-3xl border-[3px] border-coal p-5 sm:p-8", className)}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="inline-block rounded-full border-2 border-coal bg-white px-3 py-0.5 text-sm font-semibold text-coal">{tag}</p>
          <h3 className="loud mt-3 whitespace-nowrap text-[1.75rem] font-extrabold leading-none md:text-[2.75rem]">{title}</h3>
        </div>
        <div className="w-24 shrink-0 sm:w-52 lg:w-36 xl:w-52">{art}</div>
      </div>
      <div className="mt-4 max-w-[44ch] text-[17px] leading-snug md:text-lg">{children}</div>
      <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3 border-t-2 border-current pt-4 text-[15px] leading-snug sm:mt-5 sm:gap-x-6">
        {points.map(([name, text]) => (
          <div key={name}>
            <dt className="font-bold">{name}</dt>
            <dd className="m-0">{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function TwoWays() {
  return (
    <section id="auto-apply" aria-labelledby="ways-title" className="scroll-mt-16 bg-background">
      <div className={block}>
        <h2 id="ways-title" className="loud-2">
          Two kinds of job post. <b>Two ways to apply.</b>
        </h2>
        <div className="mt-7 grid gap-5 md:mt-9 lg:grid-cols-2">
          <Way
            tag="Works today"
            title="Email apply"
            className="bg-sun text-coal"
            art={<EmailArt />}
            points={[
              ["Your laptop can be off", "It works with the app closed."],
              ["Never the same job twice", "One job gets one email."],
              ["It asks when unsure", "Only a contact named? You say yes first."],
              ["Any city: paste a post", "By itself, it finds email jobs in Kerala's IT parks today."],
            ]}
          >
            The post gives an email address. HexaCV writes your CV and email and sends them, while you do something else.
          </Way>
          <Way
            tag="Planned, not ready"
            title="Form apply"
            className="bg-night text-white"
            art={<FormArt />}
            points={[
              ["You press submit", "It fills the form. You check it and send."],
              ["In your own Chrome", "It never logs in to your Naukri or LinkedIn."],
              ["Until then", "HexaCV gets the CV ready. You fill the form."],
              ["All in one list", "Track both kinds together."],
            ]}
          >
            The job has a website form. A Chrome extension will fill it from your CV, so you stop typing the same things.
          </Way>
        </div>
      </div>
    </section>
  );
}
