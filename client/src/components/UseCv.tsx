/** Whether this CV is the one in use, and one tap to make it so. */
import { onError } from "@/components/automation/ItemActions";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Check } from "lucide-react";
import { toast } from "sonner";

const jobs = (n: number) => `${n} unsent ${n === 1 ? "application" : "applications"}`;

/** Switches to a CV, and says what that changed. */
export function useUseCv() {
  const utils = trpc.useUtils();
  return trpc.cv.use.useMutation({
    onSuccess: async ({ title, remade, stopped }) => {
      await Promise.all([utils.cv.invalidate(), utils.applications.invalidate(), utils.automation.invalidate(), utils.cloudApply.invalidate()]);
      toast.success(`Now using “${title}”.`, {
        description: [
          remade ? `${jobs(remade)} switched to it. Each is fitted to its job again before it goes.` : "",
          stopped ? `${stopped} you had timed yourself ${stopped === 1 ? "was" : "were"} stopped. Read and send again.` : "",
        ].filter(Boolean).join(" ") || undefined,
        duration: 8000,
      });
    },
    onError,
  });
}

export default function UseCv({ resumeId, className }: { resumeId: string; className?: string }) {
  const state = trpc.cv.state.useQuery().data;
  const use = useUseCv();
  if (!state?.current) return null;
  const current = state.current.id === resumeId;
  if (current && state.current.sample) {
    return <div className={className}><p className="text-sm">This is the sample CV, so it is never sent to an employer. Upload your own.</p></div>;
  }
  if (current && !state.outdated) {
    return (
      <div className={className}>
        <p className="flex items-center gap-2 text-sm font-medium"><Check className="size-4 text-success" aria-hidden /> In use for your applications</p>
      </div>
    );
  }
  return (
    <div className={className}>
      <p className="min-w-0 text-sm">
        {current ? `${jobs(state.outdated)} still ${state.outdated === 1 ? "has" : "have"} an older version of this CV.` : "Use this CV? Unsent applications switch to it. Sent ones stay as they are."}
      </p>
      <Button className="mt-2 h-11 shrink-0" loading={use.isPending} onClick={() => use.mutate({ resumeId })}>
        {current ? "Update them" : "Use this CV"}
      </Button>
    </div>
  );
}
