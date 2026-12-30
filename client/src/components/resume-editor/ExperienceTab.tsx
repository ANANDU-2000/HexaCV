import { TabsContent } from "@/shared/ui/tabs";
import { Button } from "@/shared/ui/button";
import {
  Briefcase,
  Plus,
} from "lucide-react";
import { nanoid } from "nanoid";
import {
  WizardTabIntro,
  EditableEntryCard,
} from "./shared";
import { ExperienceFields } from "@/components/resume-sections/fields";

export interface ExperienceTabProps {
  getSectionContent: (type: string) => any;
  updateSection: (type: string, fields: any) => void;
  moveItem: (sectionType: string, index: number, direction: "up" | "down") => void;
}

export default function ExperienceTab({
  getSectionContent,
  updateSection,
  moveItem,
}: ExperienceTabProps) {
  return (
    <TabsContent value="experience" className="space-y-5">
      <WizardTabIntro
        description="Newest job first. Say what you did and what changed."
        action={
          <Button
            variant="outline"
            onClick={() => {
              const cur =
                getSectionContent("experience").experiences || [];
              updateSection("experience", {
                experiences: [
                  ...cur,
                  {
                    id: nanoid(),
                    company: "",
                    role: "",
                    startDate: "",
                    endDate: "",
                    current: false,
                    description: [],
                  },
                ],
              });
            }}
          >
            <Plus />
            Add position
          </Button>
        }
      />

      <div className="space-y-4">
        {(getSectionContent("experience").experiences || []).length ===
          0 && (
          <p className="text-sm text-muted-foreground">
            No positions yet. Add your first role to start your work
            history.
          </p>
        )}
        {(getSectionContent("experience").experiences || []).map(
          (exp: any, idx: number, experiences: any[]) => (
            <EditableEntryCard
              key={exp.id || idx}
              title={`Position ${idx + 1}`}
              index={idx}
              count={experiences.length}
              onMoveUp={() => moveItem("experience", idx, "up")}
              onMoveDown={() => moveItem("experience", idx, "down")}
              onDelete={() => {
                const list = (
                  getSectionContent("experience").experiences || []
                ).filter((e: any) => e.id !== exp.id);
                updateSection("experience", {
                  experiences: list,
                });
              }}
            >
              <ExperienceFields
                value={exp}
                onChange={patch => {
                  const list = [
                    ...getSectionContent("experience").experiences,
                  ];
                  list[idx] = { ...list[idx], ...patch };
                  updateSection("experience", {
                    experiences: list,
                  });
                }}
                trackBulletEdits
              />
            </EditableEntryCard>
          )
        )}
      </div>
    </TabsContent>
  );
}
