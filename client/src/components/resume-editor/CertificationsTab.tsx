import { TabsContent } from "@/shared/ui/tabs";
import { Button } from "@/shared/ui/button";
import {
  Award,
  Plus,
} from "lucide-react";
import { nanoid } from "nanoid";
import {
  WizardTabIntro,
  EditableEntryCard,
} from "./shared";
import { CertificationFields } from "@/components/resume-sections/fields";

export interface CertificationsTabProps {
  getSectionContent: (type: string) => any;
  updateSection: (type: string, fields: any) => void;
  moveItem: (sectionType: string, index: number, direction: "up" | "down") => void;
  isValidUrl: (url: string) => boolean;
}

export default function CertificationsTab({
  getSectionContent,
  updateSection,
  moveItem,
  isValidUrl,
}: CertificationsTabProps) {
  return (
    <TabsContent value="certifications" className="space-y-5">
      <WizardTabIntro
        description="Professional certifications, licenses, or credentials you have earned."
        action={
          <Button
            variant="outline"
            onClick={() => {
              const cur =
                getSectionContent("certifications")
                  .certifications || [];
              updateSection("certifications", {
                certifications: [
                  ...cur,
                  {
                    id: nanoid(),
                    name: "",
                    issuer: "",
                    date: "",
                    link: "",
                  },
                ],
              });
            }}
          >
            <Plus />
            Add certification
          </Button>
        }
      />

      <div className="space-y-4">
        {(
          getSectionContent("certifications").certifications || []
        ).length === 0 && (
          <p className="text-sm text-muted-foreground">
            No certifications added. Add licenses or credentials you
            have earned.
          </p>
        )}
        {(
          getSectionContent("certifications").certifications || []
        ).map((cert: any, idx: number, certifications: any[]) => (
          <EditableEntryCard
            key={cert.id || idx}
            title={`Certification ${idx + 1}`}
            index={idx}
            count={certifications.length}
            onMoveUp={() => moveItem("certifications", idx, "up")}
            onMoveDown={() =>
              moveItem("certifications", idx, "down")
            }
            onDelete={() => {
              const list = (
                getSectionContent("certifications")
                  .certifications || []
              ).filter((c: any) => c.id !== cert.id);
              updateSection("certifications", {
                certifications: list,
              });
            }}
          >
            <CertificationFields
              value={cert}
              onChange={patch => {
                const list = [
                  ...getSectionContent("certifications")
                    .certifications,
                ];
                list[idx] = { ...list[idx], ...patch };
                updateSection("certifications", {
                  certifications: list,
                });
              }}
              isValidUrl={isValidUrl}
            />
          </EditableEntryCard>
        ))}
      </div>
    </TabsContent>
  );
}
