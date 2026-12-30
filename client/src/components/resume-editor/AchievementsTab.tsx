import { TabsContent } from "@/shared/ui/tabs";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { cn } from "@/lib/utils";
import {
} from "./shared";

export interface AchievementsTabProps {
  getSectionContent: (type: string) => any;
  updateSection: (type: string, fields: any) => void;
}

export default function AchievementsTab({
  getSectionContent,
  updateSection,
}: AchievementsTabProps) {
  return (
    <TabsContent value="achievements" className="space-y-6">
      {/* Achievements Editor */}
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h3 className="font-medium">
            One achievement per line
          </h3>
          <Button
            variant="outline"
            onClick={() => {
              const cur =
                getSectionContent("achievements").achievements ||
                [];
              updateSection("achievements", {
                achievements: [...cur, ""],
              });
            }}
          >
            Add achievement
          </Button>
        </div>

        <div className="space-y-3">
          {(
            getSectionContent("achievements").achievements || []
          ).map((ach: string, idx: number) => (
            <div key={idx} className="flex gap-2 items-center">
              <Input
                placeholder="e.g. Winner of national hackathon out of 500+ teams"
                value={ach}
                onChange={e => {
                  const list = [
                    ...getSectionContent("achievements")
                      .achievements,
                  ];
                  list[idx] = e.target.value;
                  updateSection("achievements", {
                    achievements: list,
                  });
                }}
                className="flex-1"
              />
              <Button
                variant="ghost"
                className="text-destructive"
                onClick={() => {
                  const list = (
                    getSectionContent("achievements")
                      .achievements || []
                  ).filter((_: any, i: number) => i !== idx);
                  updateSection("achievements", {
                    achievements: list,
                  });
                }}
              >
                Remove
              </Button>
            </div>
          ))}
          {(getSectionContent("achievements").achievements || [])
            .length === 0 && (
            <p className="text-sm text-muted-foreground">
              No achievements yet.
            </p>
          )}
        </div>
      </div>
    </TabsContent>
  );
}
