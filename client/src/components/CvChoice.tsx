/** Which CV goes with one job. */
import { onError } from "@/components/automation/ItemActions";
import { selectClass } from "@/components/jobs/parts";
import { trpc } from "@/lib/trpc";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/alert-dialog";
import type { Application } from "@shared/applications";
import { useState } from "react";
import { toast } from "sonner";

type Props = {
  app: Pick<Application, "id" | "resumeId" | "resumeTitle" | "draftedAt" | "email" | "delivery">;
  disabled: boolean;
  /** Saves what is on screen first; false when that failed. */
  before: () => Promise<boolean>;
  onChanged: () => void;
};

export default function CvChoice({ app, disabled, before, onChanged }: Props) {
  const utils = trpc.useUtils();
  const resumes = trpc.resume.list.useQuery();
  const main = trpc.cv.state.useQuery().data?.current?.id;
  const [asked, setAsked] = useState<string | null>(null);
  const change = trpc.applications.changeCv.useMutation({
    onSuccess: saved => {
      utils.applications.get.setData({ id: app.id }, saved);
      toast.success(`This job now gets “${saved.application.resumeTitle}”.`);
      void Promise.all([utils.automation.invalidate(), utils.cloudApply.invalidate(), utils.cv.state.invalidate()]);
      onChanged();
    },
    onError,
  });
  const list = resumes.data ?? [];
  if (!list.length) return null;
  const go = async (resumeId: string) => {
    if (await before()) change.mutate({ id: app.id, resumeId });
  };
  const pick = (resumeId: string) => (app.draftedAt || app.email || app.delivery?.status === "scheduled" ? setAsked(resumeId) : void go(resumeId));
  return (
    <>
      <label className="mt-3 flex flex-col gap-1.5 text-sm font-medium">
        CV for this job
        <select className={`${selectClass} h-11 w-full sm:w-96`} disabled={disabled || change.isPending} value={app.resumeId} onChange={e => pick(e.target.value)}>
          {!list.some(r => r.id === app.resumeId) && <option value={app.resumeId}>{app.resumeTitle} (deleted)</option>}
          {list.map(r => (
            <option key={r.id} value={r.id}>{r.title}{r.id === main ? " (in use)" : ""}</option>
          ))}
        </select>
      </label>
      <AlertDialog open={!!asked} onOpenChange={open => !open && setAsked(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change the CV for this job?</AlertDialogTitle>
            <AlertDialogDescription>
              The fitted CV and the email are written again from the new one. Words you typed yourself stay. If an email is waiting to go, it is stopped.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep this CV</AlertDialogCancel>
            <AlertDialogAction onClick={() => asked && void go(asked)}>Change it</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
