import { useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Card, money, muted, ReasonAction, State, when } from "./parts";

function Activity({ userId }: { userId: string }) {
  const query = trpc.admin.userActivity.useQuery({ userId });
  const data = query.data;
  return (
    <State query={query}>
      {data && (
        <div className="space-y-2 rounded-lg bg-muted p-3 text-sm">
          <p>
            {data.usage.remaining} credits left ({data.usage.plan}, until {when(data.usage.until)}) · {data.savedJobs} saved jobs ·
            applications: {Object.entries(data.applicationsByStatus).map(([status, n]) => `${n} ${status}`).join(", ") || "none"}
          </p>
          <p>Payments: {data.payments.map(p => `${money(p.amountPaise)} ${p.status}`).join(", ") || "none"}</p>
          <p>Support: {data.tickets.map(t => `${t.title} (${t.status})`).join(", ") || "no requests"}</p>
          <p>Admin actions: {data.audit.map(a => `${a.action} ${when(a.createdAt)}`).join("; ") || "none"}</p>
        </div>
      )}
    </State>
  );
}

export default function Users() {
  const { user: me } = useAuth();
  const utils = trpc.useUtils();
  const [email, setEmail] = useState("");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const query = trpc.admin.users.useQuery({ email: search || undefined });
  const options = (message: string) => ({
    onSuccess: () => {
      toast.success(message);
      void utils.admin.invalidate();
    },
    onError: (error: { message: string }) => toast.error(error.message),
  });
  const suspend = trpc.admin.setSuspended.useMutation(options("Account updated."));
  const role = trpc.admin.setUserRole.useMutation(options("Role updated. It applies at their next sign-in."));
  const pass = trpc.admin.grantPass.useMutation(options("Pass updated."));

  return (
    <div className="space-y-4">
      <form
        className="flex flex-wrap gap-2"
        onSubmit={e => {
          e.preventDefault();
          setSearch(email.trim());
        }}
      >
        <Input type="email" aria-label="Find by email" placeholder="Find by exact email" value={email} onChange={e => setEmail(e.target.value)} className="min-h-11 w-full sm:w-72" />
        <Button type="submit" className="min-h-11">Find</Button>
        {search && (
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => { setSearch(""); setEmail(""); }}>
            Show newest
          </Button>
        )}
      </form>
      <State query={query} empty={query.data?.length === 0 && "No accounts found."}>
        <ul className="space-y-3">
          {query.data?.map(user => (
            <li key={user.id}>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words font-semibold">{user.name || "No name"}</p>
                    <p className="break-all text-sm">{user.email ?? user.id}</p>
                    <p className={muted}>
                      Joined {when(user.createdAt)} · last seen {when(user.lastSignedIn)}
                    </p>
                    <p className={muted}>
                      {user.plan} plan · {user.resumes} resumes · {user.applications} applications
                      {user.role === "admin" && " · admin"}
                      {user.suspended && <strong className="text-destructive"> · suspended</strong>}
                    </p>
                  </div>
                  <Button type="button" variant="ghost" className="min-h-11" aria-expanded={open === user.id} onClick={() => setOpen(open === user.id ? null : user.id)}>
                    {open === user.id ? "Close" : "Manage"}
                  </Button>
                </div>
                {open === user.id && (
                  <div className="mt-3 space-y-3">
                    <Activity userId={user.id} />
                    <div className="flex flex-wrap gap-2">
                      {user.id !== me?.id && user.role !== "admin" && (
                        <ReasonAction
                          label={user.suspended ? "Reactivate" : "Suspend"}
                          destructive={!user.suspended}
                          pending={suspend.isPending}
                          onConfirm={reason => suspend.mutate({ userId: user.id, suspended: !user.suspended, reason })}
                        />
                      )}
                      <ReasonAction label="Add a Pro pass" pending={pass.isPending} onConfirm={reason => pass.mutate({ userId: user.id, tier: "pro", reason })} />
                      {user.plan !== "free" && (
                        <ReasonAction label="End the pass" destructive pending={pass.isPending} onConfirm={reason => pass.mutate({ userId: user.id, tier: "free", reason })} />
                      )}
                      <ReasonAction
                        label={user.role === "admin" ? "Remove admin" : "Make admin"}
                        destructive
                        pending={role.isPending}
                        onConfirm={reason => role.mutate({ userId: user.id, role: user.role === "admin" ? "user" : "admin", reason })}
                      />
                    </div>
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      </State>
      <p className="text-xs text-muted-foreground">Up to 200 newest accounts. Resume contents are never shown here.</p>
    </div>
  );
}
