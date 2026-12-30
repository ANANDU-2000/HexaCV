import { trpc } from "@/lib/trpc";
import { State, Table, when } from "./parts";

export default function Audit() {
  const query = trpc.admin.audit.useQuery();
  return (
    <State
      query={query}
      empty={query.data?.length === 0 && "Nothing has been logged yet."}
    >
      <Table
        caption="Recent admin and account actions"
        head={["Action", "When", "By", "On", "Reason"]}
        rows={(query.data ?? []).map(entry => ({
          id: String(entry.id),
          cells: [
            entry.action,
            when(entry.createdAt),
            entry.actor,
            entry.target,
            entry.reason,
          ],
        }))}
      />
    </State>
  );
}
