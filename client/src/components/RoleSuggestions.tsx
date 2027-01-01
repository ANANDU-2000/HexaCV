import { lastRole, suggestRoles } from "@shared/roleSuggest";

/** Tappable role names under a comma separated roles field. */
export default function RoleSuggestions({ value, onPick }: { value: string; onPick: (next: string) => void }) {
  const { before, typed } = lastRole(value);
  const matches = suggestRoles(typed, before).filter(role => role.toLowerCase() !== typed.toLowerCase());
  if (!matches.length) return null;
  return (
    <ul aria-label="Suggested roles" className="flex list-none flex-wrap gap-2">
      {matches.map(role => (
        <li key={role}>
          <button
            type="button"
            className="min-h-11 rounded-full border border-border px-4 text-sm hover:bg-muted"
            onClick={() => onPick(`${[...before, role].join(", ")}, `)}
          >
            {role}
          </button>
        </li>
      ))}
    </ul>
  );
}
