import { useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { money, ReasonAction, State, Table, when } from "./parts";

function Activity({ userId }: { userId: string }) {
  const query = trpc.admin.userActivity.useQuery({ userId });
  const data = query.data;
  return (
    <State query={query}>
      {data && (
        <dl className="grid gap-x-4 gap-y-1 rounded-lg bg-muted p-4 text-sm sm:grid-cols-[9rem_minmax(0,1fr)]">
          {[
            [
              "Credits",
              `${data.usage.remaining} left (${data.usage.plan}, until ${when(data.usage.until)})`,
            ],
            ["Saved jobs", data.savedJobs],
            [
              "Applications",
              Object.entries(data.applicationsByStatus)
                .map(([status, n]) => `${n} ${status}`)
                .join(", ") || "None",
            ],
            [
              "Payments",
              data.payments
                .map(p => `${money(p.amountPaise)} ${p.status}`)
                .join(", ") || "None",
            ],
            [
              "Support",
              data.tickets.map(t => `${t.title} (${t.status})`).join(", ") ||
                "No requests",
            ],
            [
              "Admin actions",
              data.audit
                .map(a => `${a.action} ${when(a.createdAt)}`)
                .join("; ") || "None",
            ],
          ].map(([name, value]) => (
            <div key={name} className="contents">
              <dt className="text-muted-foreground">{name}</dt>
              <dd className="mb-2 break-words sm:mb-0">{value}</dd>
            </div>
          ))}
        </dl>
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
  const suspend = trpc.admin.setSuspended.useMutation(
    options("Account updated.")
  );
  const role = trpc.admin.setUserRole.useMutation(
    options("Role updated. It applies at their next sign-in.")
  );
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
        <Input
          type="email"
          aria-label="Find by email"
          placeholder="Find by exact email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          className="min-h-11 w-full sm:w-72"
        />
        <Button type="submit" className="min-h-11">
          Find
        </Button>
        {search && (
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            onClick={() => {
              setSearch("");
              setEmail("");
            }}
          >
            Show newest
          </Button>
        )}
      </form>
      <State
        query={query}
        empty={query.data?.length === 0 && "No accounts found."}
      >
        <Table
          caption="Accounts"
          head={["Name", "Email", "Plan", "Used", "Joined", "Last seen", ""]}
          rows={(query.data ?? []).map(user => ({
            id: user.id,
            cells: [
              <span className="flex flex-wrap items-center gap-2">
                {user.name || "No name"}
                {user.role === "admin" && <Badge variant="info">Admin</Badge>}
                {user.suspended && <Badge variant="danger">Suspended</Badge>}
              </span>,
              user.email ?? user.id,
              <span className="capitalize">{user.plan}</span>,
              `${user.resumes} ${user.resumes === 1 ? "CV" : "CVs"}, ${user.applications} ${user.applications === 1 ? "application" : "applications"}`,
              when(user.createdAt),
              when(user.lastSignedIn),
              <Button
                type="button"
                variant="outline"
                className="h-11"
                aria-expanded={open === user.id}
                aria-label={`${open === user.id ? "Close" : "Manage"} ${user.email ?? user.id}`}
                onClick={() => setOpen(open === user.id ? null : user.id)}
              >
                {open === user.id ? "Close" : "Manage"}
              </Button>,
            ],
            detail: open === user.id && (
              <div className="space-y-4">
                <Activity userId={user.id} />
                <div className="flex flex-wrap gap-2">
                  {user.id !== me?.id && user.role !== "admin" && (
                    <ReasonAction
                      label={user.suspended ? "Reactivate" : "Suspend"}
                      destructive={!user.suspended}
                      pending={suspend.isPending}
                      onConfirm={reason =>
                        suspend.mutate({
                          userId: user.id,
                          suspended: !user.suspended,
                          reason,
                        })
                      }
                    />
                  )}
                  <ReasonAction
                    label="Add a Pro pass"
                    pending={pass.isPending}
                    onConfirm={reason =>
                      pass.mutate({ userId: user.id, tier: "pro", reason })
                    }
                  />
                  {user.plan !== "free" && (
                    <ReasonAction
                      label="End the pass"
                      destructive
                      pending={pass.isPending}
                      onConfirm={reason =>
                        pass.mutate({ userId: user.id, tier: "free", reason })
                      }
                    />
                  )}
                  <ReasonAction
                    label={
                      user.role === "admin" ? "Remove admin" : "Make admin"
                    }
                    destructive
                    pending={role.isPending}
                    onConfirm={reason =>
                      role.mutate({
                        userId: user.id,
                        role: user.role === "admin" ? "user" : "admin",
                        reason,
                      })
                    }
                  />
                </div>
              </div>
            ),
          }))}
        />
      </State>
      <p className="text-xs text-muted-foreground">
        Up to 200 newest accounts. Resume contents are never shown here.
      </p>
    </div>
  );
}
