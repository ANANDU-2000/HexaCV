import { type ReactNode } from "react";
import { Button } from "@/shared/ui/button";
import { ArrowUp, ArrowDown, type LucideIcon } from "lucide-react";

export const EDITOR_CONTROL_CLASS =
  "rounded-lg border-border bg-muted text-foreground focus-visible:ring-ring text-sm";
export const EDITOR_INPUT_CLASS = `h-10 ${EDITOR_CONTROL_CLASS}`;
export const EDITOR_LABEL_CLASS = "text-xs font-semibold text-muted-foreground";
export const EDITOR_ADD_BUTTON_CLASS =
  "shrink-0 gap-1.5 h-8 text-xs font-semibold border-border hover:bg-muted hover:text-foreground rounded-lg";
export const EDITOR_ENTRY_CARD_CLASS =
  "border border-border p-5 rounded-xl space-y-4 bg-muted hover:border-muted-foreground/40 transition-colors";

/** A line saying what goes in the section, with its add button. The section's name is on its row. */
export function WizardTabIntro({
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="min-w-0 flex-1 basis-48 text-xs text-muted-foreground">{description}</p>
      {action}
    </div>
  );
}

export function EditableEntryCard({
  icon: Icon,
  title,
  index,
  count,
  onMoveUp,
  onMoveDown,
  onDelete,
  children,
}: {
  icon: LucideIcon;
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
        <span className="text-xs font-bold text-muted-foreground flex items-center gap-1.5">
          <Icon className="w-3 h-3 text-muted-foreground" />
          {title}
        </span>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11 text-muted-foreground hover:text-foreground"
            onClick={onMoveUp}
            disabled={index === 0}
            title="Move Up"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11 text-muted-foreground hover:text-foreground"
            onClick={onMoveDown}
            disabled={index === count - 1}
            title="Move Down"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive min-h-11"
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
