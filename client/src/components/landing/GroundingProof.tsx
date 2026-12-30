/** One line before and after, so the promise can be judged. */
export default function GroundingProof() {
  return (
    <section aria-labelledby="proof-title">
      <h2 id="proof-title" className="text-2xl font-semibold tracking-tight">If it isn't in your source, it doesn't stay</h2>
      <p className="mt-3 text-muted-foreground">
        HexaCV rewrites for clarity, then checks each claim against your upload or notes. The check is automatic, so read the
        result before you send it.
      </p>
      <dl className="mt-6 divide-y divide-border border-y border-border">
        <div className="grid gap-x-8 gap-y-1 py-5 sm:grid-cols-[8rem_1fr]">
          <dt className="font-semibold">Before</dt>
          <dd className="text-muted-foreground">
            Responsible for working on the company website in React and helping the team with reviews and releases.
          </dd>
        </div>
        <div className="grid gap-x-8 gap-y-1 bg-accent-soft px-4 py-5 sm:-mx-4 sm:grid-cols-[8rem_1fr]">
          <dt className="font-semibold">After</dt>
          <dd>Built and maintained the company website in React, working with the team on reviews and releases.</dd>
        </div>
      </dl>
      <p className="mt-3 text-sm text-muted-foreground">An example. The same facts in clearer words, with no numbers added.</p>
    </section>
  );
}
