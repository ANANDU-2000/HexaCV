import { useState, type ReactNode } from "react";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/shared/ui/dialog";
import { Textarea } from "@/shared/ui/textarea";

/**
 * Asks before a change that matters. `reason` decides whether the person must say
 * why ("required"), may ("optional"), or isn't asked ("none"). It goes in the audit log.
 */
export function Ask({
  title,
  text,
  action,
  reason = "required",
  destructive,
  pending,
  onConfirm,
  fields,
  children,
  open: controlled,
  onOpenChange,
}: {
  title: string;
  text: ReactNode;
  action: string;
  reason?: "required" | "optional" | "none";
  destructive?: boolean;
  pending?: boolean;
  onConfirm: (reason: string) => void;
  /** Anything to fill in before confirming. */
  fields?: ReactNode;
  /** The button that opens it. Leave out when `open` is given. */
  children?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [own, setOwn] = useState(false);
  const [why, setWhy] = useState("");
  const open = controlled ?? own;
  const setOpen = (next: boolean) => {
    if (next) setWhy("");
    setOwn(next);
    onOpenChange?.(next);
  };
  const ready = reason !== "required" || why.trim().length >= 3;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {children && <DialogTrigger asChild>{children}</DialogTrigger>}
      <DialogContent className="sm:max-w-md">
        <form
          className="grid gap-4"
          onSubmit={e => {
            e.preventDefault();
            e.stopPropagation();
            if (!ready) return;
            onConfirm(why.trim());
            setOpen(false);
          }}
        >
          <DialogHeader className="text-left">
            <DialogTitle className="pr-8 leading-6">{title}</DialogTitle>
            <DialogDescription asChild><div>{text}</div></DialogDescription>
          </DialogHeader>
          {fields}
          {reason !== "none" && (
            <label className="text-[13px] font-medium text-foreground">
              {reason === "required" ? "Reason" : "Reason (optional)"}
              <Textarea
                value={why}
                onChange={e => setWhy(e.target.value)}
                maxLength={500}
                rows={3}
                required={reason === "required"}
                className="mt-1.5 font-normal"
              />
              <span className="mt-1 block text-xs font-normal text-muted-foreground">Saved in the audit log with your name.</span>
            </label>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" variant={destructive ? "destructive" : "default"} disabled={!ready || pending}>{action}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
