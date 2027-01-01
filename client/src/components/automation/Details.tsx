/** A person's details for company forms, filled from their CV and changed in one place. */
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { selectClass } from "@/components/jobs/parts";
import { DETAIL_FIELDS, FRESHER_DETAILS } from "@shared/cloudApply";
import { useState } from "react";

const GROUPS = ["About you", "Work", "What you agree to", "Education", "Links"] as const;

/** Set up once; every company form is filled from it. */
export default function Details({ saved, saving, hide = [], onSave }: { saved: Record<string, string>; saving: boolean; /** Asked elsewhere on the same page. */ hide?: string[]; onSave: (details: Record<string, string>) => void }) {
  const [values, setValues] = useState<Record<string, string>>(saved);
  const set = (id: string, value: string) => setValues(current => ({ ...current, [id]: value }));
  return (
    <form
      className="mt-3 space-y-4"
      onSubmit={e => {
        e.preventDefault();
        onSave(values);
      }}
    >
      <p className="text-sm">Fill this once. We use it on every form and ask only for what is new. * is needed.</p>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" className="size-5 accent-primary" onChange={e => e.target.checked && setValues(current => ({ ...current, ...FRESHER_DETAILS }))} />
        I'm a fresher (no job yet)
      </label>
      {GROUPS.map(group => (
        <fieldset key={group} className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-2 text-sm font-semibold">{group}</legend>
          {DETAIL_FIELDS.filter(f => f.group === group && !hide.includes(f.id)).map(field => (
            <label key={field.id} className="block text-sm">
              {field.label}
              {field.required && " *"}
              {field.options ? (
                <select className={`${selectClass} mt-1 h-11 w-full`} required={field.required} value={values[field.id] ?? ""} onChange={e => set(field.id, e.target.value)}>
                  <option value="">Choose</option>
                  {field.options.map(option => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              ) : (
                <Input className="mt-1 h-11" maxLength={300} required={field.required} placeholder={field.hint} value={values[field.id] ?? ""} onChange={e => set(field.id, e.target.value)} />
              )}
            </label>
          ))}
        </fieldset>
      ))}
      <Button type="submit" className="h-11" disabled={saving}>
        Save my details
      </Button>
    </form>
  );
}
