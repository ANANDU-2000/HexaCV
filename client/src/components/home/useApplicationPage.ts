/** The CV one application uses, laid out as it prints, with the lines written for that job. */
import type { RouterOutputs } from "@/lib/trpc";
import { applyChanges } from "@shared/applications";
import { layoutCv, PdfError } from "@shared/cvPdf";
import { useMemo } from "react";

type View = RouterOutputs["applications"]["get"];

export function useApplicationPage(view?: View) {
  return useMemo(() => {
    if (!view) return null;
    const { application: app, skills } = view;
    try {
      const layout = layoutCv(applyChanges(app.sections, app.changes, skills.matched), app.templateId);
      // Skills are only put in another order, so they aren't marked as new words.
      const fresh = app.changes
        .filter(c => c.accepted && c.kind !== "skills")
        .flatMap(c => c.after.filter((line, i) => !c.own?.includes(i) && !c.before.includes(line)));
      return { layout, fresh };
    } catch (error) {
      if (!(error instanceof PdfError)) throw error;
      return null;
    }
  }, [view]);
}
