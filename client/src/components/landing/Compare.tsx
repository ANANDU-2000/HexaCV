/** Why so many applications get no reply, and what HexaCV does about each reason. Every line is true of the product today. */
import { Link } from "wouter";
import { Check, X } from "lucide-react";
import { AshaTired, Hexa } from "./Characters";
import { block, textLink } from "./styles";

const ROWS: [what: string, byHand: string, withHexa: string][] = [
  ["Which jobs", "You apply to everything, even jobs asking for 3\u00a0years", "It skips jobs asking for years you don't have, and tells you why"],
  ["Your CV", "The same CV for every job, lost in the pile", "Your CV matched to each job, with its own email, only from your facts"],
  ["When", "You find the job days later", "It checks for new jobs every hour"],
  ["Where it lands", "In a long list on a job site", "In the inbox the employer gave for applications"],
];

const SURVEY = "https://www.outlookmoney.com/news/7-in-10-young-indian-professionals-find-first-jobs-harder-to-get-indeed-report-shows";

const cell = "w-1/2 px-3 py-3 align-top text-[15px] leading-snug sm:px-6 sm:py-4 sm:text-lg lg:w-auto";

export default function Compare() {
  return (
    <section aria-labelledby="compare-title" className="bg-background">
      <div className={`${block} pb-0 md:pb-0`}>
        <h2 id="compare-title" className="loud-2">
          Why nobody replies, <b>and what Hexa does about it.</b>
        </h2>
        <p className="mt-4 max-w-[62ch] text-[17px] leading-snug md:text-lg">
          It is not only you. In Indeed's 2026 fresher hiring report, <strong>61% said they rarely hear back</strong> after applying.{" "}
          <a href={SURVEY} target="_blank" rel="noreferrer" className="underline underline-offset-4 outline-none focus-visible:ring-4 focus-visible:ring-sun">Source: Outlook Money</a>
        </p>
        <div className="mt-7 overflow-hidden rounded-3xl border-[3px] border-coal md:mt-9">
          <table className="w-full table-fixed border-collapse text-left">
            <thead>
              <tr>
                <td className="hidden w-[18%] border-r-[3px] border-coal bg-white lg:table-cell" />
                <th scope="col" className="bg-[#E8ECEA] px-3 pt-4 align-bottom font-normal text-coal sm:px-6">
                  <span className="flex flex-wrap items-end justify-between gap-x-3">
                    <span className="loud pb-3 text-xl font-semibold leading-none sm:text-3xl">By yourself</span>
                    <AshaTired className="-mb-1 w-28 sm:w-44" />
                  </span>
                </th>
                <th scope="col" className="border-l-[3px] border-coal bg-loud px-3 pt-4 align-bottom font-normal text-white sm:px-6">
                  <span className="flex flex-wrap items-end justify-between gap-x-3">
                    <span className="loud pb-3 text-xl font-extrabold leading-none sm:text-3xl">With HexaCV</span>
                    <Hexa mood="sending" className="mb-1 w-[4.75rem] sm:w-32" />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map(([what, byHand, withHexa]) => (
                <tr key={what} className="border-t-2 border-coal">
                  <th scope="row" className="hidden border-r-[3px] border-coal bg-white px-6 py-4 align-top text-lg font-bold text-coal lg:table-cell">{what}</th>
                  <td className={`${cell} bg-[#F3F5F4] text-coal`}>
                    <span className="mb-0.5 block text-[13px] font-bold sm:text-sm lg:hidden">{what}</span>
                    <span className="flex gap-2">
                      <X className="mt-0.5 hidden size-5 shrink-0 text-[#A33A1C] sm:block" strokeWidth={2.5} aria-hidden />
                      {byHand}
                    </span>
                  </td>
                  <td className={`${cell} border-l-[3px] border-coal bg-[#E4F6EC] font-semibold text-coal`}>
                    <span className="mb-0.5 block text-[13px] font-bold text-[#075537] sm:text-sm lg:hidden">{what}</span>
                    <span className="flex gap-2">
                      <Check className="mt-0.5 hidden size-5 shrink-0 text-loud sm:block" strokeWidth={3} aria-hidden />
                      {withHexa}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-x-5 text-[15px] text-muted-foreground">
          Looking at other apps too? We list prices and where they do better.
          <Link href="/vs/arya" className={textLink}>HexaCV vs Arya</Link>
          <Link href="/vs/fastapply" className={textLink}>HexaCV vs FastApply</Link>
        </p>
      </div>
    </section>
  );
}
