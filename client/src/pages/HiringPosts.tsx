/** Add a hiring post you found, check what it says, and keep it with your jobs. */
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Chip, SignInPrompt } from "@/components/jobs/parts";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Textarea } from "@/shared/ui/textarea";
import { ROUTE_LABEL, rolesIn, type PostAnalysis } from "@shared/hiring";
import { ArrowLeft, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

/** Field checks come back as a list; show the first message of it. */
const errorText = (error: { message: string }) => error.message.match(/"message":\s*"([^"]+)"/)?.[1] ?? error.message;

const blank = { title: "", company: "", location: "", deadline: "", salary: "", applyUrl: "", email: "", postedOn: "" };

export default function HiringPosts() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  // A post typed into an application can be carried over instead of pasted again.
  const [text, setText] = useState(() => sessionStorage.getItem("hexacv:post") ?? "");
  useEffect(() => sessionStorage.removeItem("hexacv:post"), []);
  const [sourceUrl, setSourceUrl] = useState("");
  const [analysis, setAnalysis] = useState<PostAnalysis | null>(null);
  const [form, setForm] = useState(blank);
  const [confirmEmail, setConfirmEmail] = useState(false);
  const posts = trpc.hiring.list.useQuery(undefined, { enabled: !!user });

  useEffect(() => {
    document.title = "Add a hiring post | HexaCV";
  }, []);

  const read = trpc.hiring.analyze.useMutation({
    onSuccess: found => {
      setAnalysis(found);
      setConfirmEmail(false);
      const { title, company, location, deadline, salary, applyUrl } = found;
      setForm({ ...blank, title, company, location, deadline, salary, applyUrl, email: found.emails[0]?.email ?? "" });
    },
    onError: error => toast.error(errorText(error)),
  });
  const save = trpc.hiring.save.useMutation({
    onSuccess: async () => {
      await utils.hiring.list.invalidate();
      setText("");
      setSourceUrl("");
      setAnalysis(null);
      toast.success("Post saved.");
    },
    onError: error => toast.error(errorText(error)),
  });
  const remove = trpc.hiring.remove.useMutation({
    onSuccess: () => utils.hiring.list.invalidate(),
    onError: error => toast.error(error.message),
  });

  const email = form.email.trim().toLowerCase();
  const fromPost = analysis?.emails.find(e => e.email === email);
  const roles = rolesIn(form.title);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({ ...form, text, sourceUrl, postedOn: form.postedOn || null, email: email || null, confirmEmail });
  };
  const field = (key: keyof typeof blank) => ({
    value: form[key],
    className: "h-11",
    onChange: (e: { target: { value: string } }) => setForm(current => ({ ...current, [key]: e.target.value })),
  });
  const label = "flex flex-col gap-1 text-sm font-medium";

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-2xl">
        <Link href="/jobs" className="inline-flex h-11 items-center gap-1 text-sm text-muted-foreground no-underline hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Jobs
        </Link>
        <h1 className="font-display text-3xl">Add a hiring post</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Paste a recruiter's post. Only you can see it, and nothing is sent from this page.
        </p>

        {!user && (
          <div className="mt-5">
            <SignInPrompt title="Keep hiring posts with your jobs" body="Log in to add one." />
          </div>
        )}

        {user && (
          <div className="mt-5 space-y-4 rounded-xl border border-border bg-card p-4">
            <label className={label}>
              The post
              <Textarea
                rows={8}
                maxLength={10000}
                value={text}
                onChange={e => {
                  setText(e.target.value);
                  setAnalysis(null);
                }}
              />
            </label>
            <label className={label}>
              Link to the post (optional)
              <Input type="url" placeholder="https://" className="h-11" value={sourceUrl} onChange={e => setSourceUrl(e.target.value)} />
            </label>
            {!analysis && (
              <Button className="h-12 w-full" disabled={read.isPending || text.trim().length < 30} onClick={() => read.mutate({ text, sourceUrl })}>
                {read.isPending ? "Reading…" : "Read the post"}
              </Button>
            )}
          </div>
        )}

        {user && analysis && (
          <form onSubmit={submit} className="mt-4 space-y-4 rounded-xl border border-border bg-card p-4">
            <div className="flex flex-wrap gap-2">
              <Chip>{ROUTE_LABEL[analysis.route]}</Chip>
              {analysis.minYears !== null && <Chip>{analysis.minYears}+ yrs</Chip>}
              {analysis.freshers && <Chip>Mentions freshers</Chip>}
              {analysis.urgent && <Chip>Says urgent</Chip>}
              {analysis.skills.slice(0, 8).map(skill => (
                <Chip key={skill}>{skill}</Chip>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">Check these against the post and fill in what's missing.</p>
            <label className={label}>
              Job title
              <Input {...field("title")} required minLength={2} maxLength={150} />
            </label>
            {roles.length > 0 && (
              <div role="group" aria-label="Which role are you applying for?">
                <p className="text-sm">The post lists several roles. Which one are you applying for?</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {roles.map(role => (
                    <Button key={role} type="button" variant="outline" className="h-11" onClick={() => setForm(current => ({ ...current, title: role }))}>
                      {role}
                    </Button>
                  ))}
                </div>
              </div>
            )}
            <label className={label}>
              Company
              <Input {...field("company")} required maxLength={100} />
            </label>
            <label className={label}>
              Location
              <Input {...field("location")} maxLength={150} />
            </label>
            <label className={label}>
              Email for applications
              <Input {...field("email")} type="email" maxLength={200} placeholder="Leave empty if the post gives none" />
              {fromPost && <span className="text-xs font-normal text-muted-foreground">From the post: “{fromPost.context}”</span>}
            </label>
            {email && !fromPost && (
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-primary" checked={confirmEmail} onChange={e => setConfirmEmail(e.target.checked)} />
                This address takes applications for this job. I did not guess it.
              </label>
            )}
            {analysis.rejected.map(item => (
              <p key={item.email} className="text-sm text-muted-foreground">
                Not used: {item.email}. {item.reason}
              </p>
            ))}
            <label className={label}>
              Link to apply (optional)
              <Input {...field("applyUrl")} type="url" placeholder="https://" maxLength={2000} />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={label}>
                Posted on (if you know)
                <Input {...field("postedOn")} type="date" />
              </label>
              <label className={label}>
                Last date to apply
                <Input {...field("deadline")} maxLength={40} />
              </label>
            </div>
            <label className={label}>
              Pay, as written
              <Input {...field("salary")} maxLength={60} />
            </label>
            <Button type="submit" className="h-12 w-full" disabled={save.isPending || roles.length > 0}>
              {save.isPending ? "Saving…" : "Save post"}
            </Button>
          </form>
        )}

        {!!posts.data?.length && (
          <section className="mt-8">
            <h2 className="font-display text-xl">Your posts</h2>
            <ul className="mt-3 space-y-3">
              {posts.data.map(post => (
                <li key={post.id} className="rounded-xl border border-border bg-card p-4">
                  <p className="font-display text-lg">{post.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {post.company}
                    {post.location && ` · ${post.location}`}
                  </p>
                  <p className="mt-2 text-sm">{post.email ? `By email to ${post.email}` : ROUTE_LABEL[post.route]}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button asChild className="h-11">
                      <Link href={`/apply/new?post=${post.id}`}>Prepare application</Link>
                    </Button>
                    {post.applyUrl && (
                      <Button asChild variant="outline" className="h-11">
                        <a href={post.applyUrl} target="_blank" rel="noopener noreferrer">
                          Open link
                        </a>
                      </Button>
                    )}
                    <Button variant="ghost" className="h-11" aria-label={`Delete ${post.title}`} onClick={() => remove.mutate({ id: post.id })}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}
