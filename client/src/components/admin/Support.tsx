import { toast } from "sonner";
import { selectClass } from "@/components/jobs/parts";
import { trpc } from "@/lib/trpc";
import { Card, muted, State, when } from "./parts";

export default function Support() {
  const utils = trpc.useUtils();
  const query = trpc.admin.tickets.useQuery();
  const setStatus = trpc.admin.setTicketStatus.useMutation({
    onSuccess: () => {
      toast.success("Request updated.");
      void utils.admin.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  return (
    <State query={query} empty={query.data?.length === 0 && "No support requests."}>
      <ul className="space-y-3">
        {query.data?.map(ticket => (
          <li key={ticket.id}>
            <Card title={ticket.title}>
              <p className="whitespace-pre-wrap break-words text-sm">{ticket.description}</p>
              <p className={`${muted} mt-2 break-all`}>
                {ticket.email ?? ticket.userId} · {when(ticket.createdAt)} · {ticket.priority} priority
              </p>
              <label className="mt-3 flex flex-wrap items-center gap-2 text-sm font-semibold">
                Status
                <select
                  className={selectClass}
                  value={ticket.status}
                  onChange={e => setStatus.mutate({ id: ticket.id, status: e.target.value as "open" | "in_progress" | "resolved" })}
                >
                  <option value="open">Open</option>
                  <option value="in_progress">In progress</option>
                  <option value="resolved">Resolved</option>
                </select>
              </label>
            </Card>
          </li>
        ))}
      </ul>
    </State>
  );
}
