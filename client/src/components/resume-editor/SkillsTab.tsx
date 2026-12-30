import { TabsContent } from "@/shared/ui/tabs";
import { Button } from "@/shared/ui/button";
import {
  Code,
  Plus,
} from "lucide-react";
import {
  WizardTabIntro,
} from "./shared";
import { SkillCategoryFields } from "@/components/resume-sections/fields";

export interface SkillsTabProps {
  getSectionContent: (type: string) => any;
  updateSection: (type: string, fields: any) => void;
}

export default function SkillsTab({
  getSectionContent,
  updateSection,
}: SkillsTabProps) {
  return (
    <TabsContent value="skills" className="space-y-5">
      <WizardTabIntro
        description="Group skills by kind, such as languages, frameworks and tools."
        action={
          <Button
            variant="outline"
            onClick={() => {
              const cur = getSectionContent("skills").skills || [];
              updateSection("skills", {
                skills: [...cur, { category: "", skills: [] }],
              });
            }}
          >
            <Plus />
            Add category
          </Button>
        }
      />

      <div className="space-y-3">
        {(getSectionContent("skills").skills || []).length === 0 && (
          <p className="text-sm text-muted-foreground">
            No skills yet.
          </p>
        )}
        {(getSectionContent("skills").skills || []).map(
          (group: any, idx: number) => (
            <div
              key={idx}
              className="space-y-3 border-t border-border pt-5"
            >
              <SkillCategoryFields
                value={group}
                onChange={patch => {
                  const list = [
                    ...getSectionContent("skills").skills,
                  ];
                  list[idx] = { ...list[idx], ...patch };
                  updateSection("skills", { skills: list });
                }}
                action={
                  <Button
                    variant="ghost"
                    className="shrink-0 text-destructive"
                    onClick={() => {
                      const list = (
                        getSectionContent("skills").skills || []
                      ).filter((_: any, i: number) => i !== idx);
                      updateSection("skills", { skills: list });
                    }}
                  >
                    Remove
                  </Button>
                }
              />
            </div>
          )
        )}
      </div>
    </TabsContent>
  );
}
