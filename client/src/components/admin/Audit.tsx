import { trpc } from "@/lib/trpc";
import { Card, muted, State, when } from "./parts";

export default function Audit() {
  const query = trpc.admin.audit.useQuery();
  return (
    <Card title="Recent admin and account actions">
      <State query={query} empty={query.data?.length === 0 && "Nothing has been logged yet."}>
        <ul className="divide-y divide-border">
          {query.data?.map(entry => (
            <li key={entry.id} className="py-2">
              <p className="text-sm font-semibold">{entry.action}</p>
              <p className={`${muted} break-all`}>
                {when(entry.createdAt)} · by {entry.actor}
                {entry.target && ` · on ${entry.target}`}
              </p>
              {entry.reason && <p className="break-words text-sm">{entry.reason}</p>}
            </li>
          ))}
        </ul>
      </State>
    </Card>
  );
}
