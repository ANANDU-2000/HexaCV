import { TabsContent } from "@/shared/ui/tabs";
import { Label } from "@/shared/ui/label";
import { Textarea } from "@/shared/ui/textarea";
import { AlignLeft } from "lucide-react";
import {
  WizardTabIntro,
  EDITOR_CONTROL_CLASS,
  EDITOR_LABEL_CLASS,
} from "./shared";

export interface SummaryTabProps {
  getSectionContent: (type: string) => any;
  updateSection: (type: string, fields: any) => void;
}

export default function SummaryTab({ getSectionContent, updateSection }: SummaryTabProps) {
  return (
    <TabsContent value="summary" className="space-y-5">
      <WizardTabIntro
        icon={AlignLeft}
        title="Professional Summary"
        description="A brief paragraph highlighting your career goals, key skills, and achievements."
      />
      <div className="space-y-3">
        <Label htmlFor="edit-summary" className={EDITOR_LABEL_CLASS}>
          Summary
        </Label>
        <Textarea
          id="edit-summary"
          placeholder="Write a brief professional summary highlighting your key skills, experience, and achievements..."
          value={getSectionContent("summary").summary || ""}
          onChange={e =>
            updateSection("summary", {
              summary: e.target.value,
              summaryUserEdited: true,
            })
          }
          rows={8}
          className={`${EDITOR_CONTROL_CLASS} leading-relaxed`}
        />
      </div>
    </TabsContent>
  );
}
