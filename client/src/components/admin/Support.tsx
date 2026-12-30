import { toast } from "sonner";
import { selectClass } from "@/components/jobs/parts";
import { trpc } from "@/lib/trpc";
import { muted, State, when } from "./parts";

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
    <State
      query={query}
      empty={query.data?.length === 0 && "No support requests."}
    >
      <ul className="divide-y divide-border border-y border-border">
        {query.data?.map(ticket => (
          <li
            key={ticket.id}
            className="grid gap-x-8 gap-y-3 py-5 md:grid-cols-[minmax(0,1fr)_14rem]"
          >
            <div className="min-w-0">
              <h2 className="break-words font-semibold">{ticket.title}</h2>
              <p className="mt-1 max-w-[75ch] whitespace-pre-wrap break-words">
                {ticket.description}
              </p>
            </div>
            <div>
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Status
                <select
                  className={selectClass}
                  value={ticket.status}
                  onChange={e =>
                    setStatus.mutate({
                      id: ticket.id,
                      status: e.target.value as
                        | "open"
                        | "in_progress"
                        | "resolved",
                    })
                  }
                >
                  <option value="open">Open</option>
                  <option value="in_progress">In progress</option>
                  <option value="resolved">Resolved</option>
                </select>
              </label>
              <p className={`${muted} mt-3 [overflow-wrap:anywhere]`}>
                {ticket.email ?? ticket.userId}
              </p>
              <p className={muted}>{when(ticket.createdAt)}</p>
              <p className={`${muted} first-letter:uppercase`}>
                {ticket.priority} priority
              </p>
            </div>
          </li>
        ))}
      </ul>
    </State>
  );
}
