import { type ReactNode } from "react";
import { Button } from "@/shared/ui/button";
import { ArrowDown, ArrowUp } from "lucide-react";

export const EDITOR_ENTRY_CARD_CLASS = "space-y-4 border-t border-border pt-5";

/** A line saying what goes in the section, with its add button. The section's name is on its row. */
export function WizardTabIntro({
  description,
  action,
}: {
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="min-w-0 flex-1 basis-48 text-sm text-muted-foreground">{description}</p>
      {action}
    </div>
  );
}

export function EditableEntryCard({
  title,
  index,
  count,
  onMoveUp,
  onMoveDown,
  onDelete,
  children,
}: {
  title: string;
  index: number;
  count: number;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
  children: ReactNode;
}) {
  return (
    <div className={EDITOR_ENTRY_CARD_CLASS}>
      <div className="flex justify-between items-center">
        <h3 className="font-medium">{title}</h3>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground"
            onClick={onMoveUp}
            disabled={index === 0}
            aria-label={`Move ${title} up`}
          >
            <ArrowUp />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground"
            onClick={onMoveDown}
            disabled={index === count - 1}
            aria-label={`Move ${title} down`}
          >
            <ArrowDown />
          </Button>
          <Button
            variant="ghost"
            className="text-destructive"
            aria-label={`Delete ${title}`}
            onClick={onDelete}
          >
            Delete
          </Button>
        </div>
      </div>
      {children}
    </div>
  );
}
