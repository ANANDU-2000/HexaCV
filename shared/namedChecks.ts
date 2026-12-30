/**
 * One thing a tool looked at. It replaces the old percentage scores: a person
 * can read what was checked and what was found, and act on it.
 */
export type NamedCheckState = "found" | "attention" | "not_checked";

export interface NamedCheck {
  id: string;
  name: string;
  /** What the tool read to reach the state. */
  looked: string;
  state: NamedCheckState;
  details: string[];
}
