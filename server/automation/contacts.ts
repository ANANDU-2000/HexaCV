/**
 * Contact addresses a person has confirmed take applications. Kept for one
 * person, and for that company, source and address only: a changed address is
 * asked about again.
 */
import { hashOf } from "../jobs/normalize";
import { getStore } from "../store";

const CONTACTS = "confirmedContacts";

export type Contact = { company: string; source: string; email: string };

export const contactId = (userId: string, { company, source, email }: Contact) =>
  `${userId}_${hashOf(company.toLowerCase().replace(/[^a-z0-9]+/g, ""), source, email.toLowerCase())}`;

export async function rememberContact(userId: string, contact: Contact): Promise<void> {
  const id = contactId(userId, contact);
  await getStore().set(CONTACTS, id, { id, userId, ...contact, confirmedAt: new Date().toISOString() });
}

export const isConfirmed = async (userId: string, contact: Contact) =>
  !!(await getStore().get(CONTACTS, contactId(userId, contact)));

export async function confirmedIds(userId: string): Promise<Set<string>> {
  const rows = await getStore().list<{ id: string }>(CONTACTS, { where: [["userId", "==", userId]] });
  return new Set(rows.map(row => row.id));
}

export const forgetContact = (userId: string, contact: Contact) => getStore().delete(CONTACTS, contactId(userId, contact));
