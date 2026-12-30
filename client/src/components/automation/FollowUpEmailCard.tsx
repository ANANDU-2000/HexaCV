/**
 * Manual, human-confirmed follow-up email card for sent email applications.
 * Uses HexaCV's existing `gmail.send` scope only (zero `gmail.readonly`, zero CASA Tier 2).
 */
import { useEffect, useState } from "react";
import { Check, Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Textarea } from "@/shared/ui/textarea";

export default function FollowUpEmailCard({ applicationId }: { applicationId: string }) {
  const utils = trpc.useUtils();
  const preview = trpc.automation.followUpPreview.useQuery({ applicationId });
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [seeded, setSeeded] = useState(false);

  useEffect(() => {
    if (preview.data && !seeded) {
      setSubject(preview.data.subject);
      setBody(preview.data.body);
      setSeeded(true);
    }
  }, [preview.data, seeded]);

  const send = trpc.automation.sendFollowUp.useMutation({
    onSuccess: res => {
      toast.success(res.test ? `Test follow-up sent to ${res.to}.` : `Follow-up sent to ${res.to}.`);
      void utils.automation.followUpPreview.invalidate({ applicationId });
      void utils.applications.get.invalidate({ id: applicationId });
      void utils.applications.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  if (preview.isLoading || !preview.data) return null;
  const data = preview.data;

  // Hide completely when the application was never sent via email and no follow-up was recorded.
  if (!data.followUpSentAt && !data.to) return null;

  return (
    <section className="mt-4 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-xl">
          <Mail className="h-4 w-4 text-primary" aria-hidden /> Follow-up email
        </h2>
        {data.followUpSentAt ? (
          <span className="inline-flex items-center gap-1 rounded-md bg-success-soft px-2 py-0.5 text-xs font-medium text-[color:var(--success)]">
            <Check className="h-3.5 w-3.5" aria-hidden />
            Sent {new Date(data.followUpSentAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
          </span>
        ) : data.eligible ? (
          <span className="text-xs text-muted-foreground tabular-nums">
            {data.daysSinceSent} day{data.daysSinceSent === 1 ? "" : "s"} since sent
            {data.recommended ? " · good time to follow up" : " · recommended after day 5"}
          </span>
        ) : null}
      </div>

      {data.followUpSentAt ? (
        <p className="mt-2 text-sm text-muted-foreground">
          You already sent a follow-up to <span className="font-medium text-foreground">{data.to}</span>. Mark the status above if they reply.
        </p>
      ) : !data.eligible ? (
        <p className="mt-2 text-sm text-muted-foreground">{data.reason}</p>
      ) : (
        <div className="mt-3 space-y-3">
          <p className="text-xs text-muted-foreground">
            To: <span className="font-medium text-foreground">{data.to}</span> · Sent from your connected Gmail only when you click send.
            {data.testOnly ? " (Server is in test mode — emails go to your own inbox.)" : ""}
          </p>
          <label className="block space-y-1 text-sm font-medium">
            <span>Subject</span>
            <Input value={subject} maxLength={200} onChange={e => setSubject(e.target.value)} />
          </label>
          <label className="block space-y-1 text-sm font-medium">
            <span>Message</span>
            <Textarea rows={6} maxLength={4000} value={body} onChange={e => setBody(e.target.value)} />
          </label>

          {data.gmail.status !== "connected" ? (
            <p className="text-xs text-warning">Connect Gmail on the Auto Apply page before sending a follow-up.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={send.isPending || !subject.trim() || !body.trim()}
                onClick={() => send.mutate({ applicationId, subject, body, test: data.testOnly })}
              >
                {send.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                {data.testOnly ? "Send test to myself" : "Send follow-up via Gmail"}
              </Button>
              {!data.testOnly && (
                <Button
                  variant="outline"
                  disabled={send.isPending || !subject.trim() || !body.trim()}
                  onClick={() => send.mutate({ applicationId, subject, body, test: true })}
                >
                  Send test to myself
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
