import type { ReactNode } from "react";
import { useIsMobile } from "@/shared/hooks/useMobile";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/shared/ui/sheet";

/** Details beside the list they came from: from the side on a desktop, from below on a phone. */
export function Drawer({ open, onClose, title, about, children, actions }: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  about?: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
}) {
  const phone = useIsMobile();
  return (
    <Sheet open={open} onOpenChange={next => !next && onClose()}>
      <SheetContent
        side={phone ? "bottom" : "right"}
        className={phone ? "h-[92svh] gap-0 rounded-t-[16px]" : "w-full gap-0 sm:max-w-[600px]"}
      >
        <div className="border-b border-border-subtle py-3.5 pl-4 pr-14 sm:pl-6">
          <SheetTitle className="text-lg leading-6 [overflow-wrap:anywhere]">{title}</SheetTitle>
          <SheetDescription className={about ? "mt-1 [overflow-wrap:anywhere]" : "sr-only"}>{about ?? "Details"}</SheetDescription>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">{children}</div>
        {actions && <div className="grid grid-cols-2 gap-2 border-t border-border-subtle px-4 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-3 max-sm:[&>:last-child:nth-child(odd)]:col-span-2 sm:flex sm:flex-wrap sm:px-6">{actions}</div>}
      </SheetContent>
    </Sheet>
  );
}
