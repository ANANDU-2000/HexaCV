/**
 * The only storage surface the server uses. Collections are top level and every
 * user-owned document carries `userId`.
 *
 * Queries use equality filters (plus, at most, one range on a single field), so
 * Firestore needs no composite indexes. Sort small per-user sets in memory.
 */
export type WhereOp = "==" | ">=";

export type Where = [field: string, op: WhereOp, value: unknown];

export type ListOptions = {
  where?: Where[];
  orderBy?: [field: string, direction: "asc" | "desc"];
  limit?: number;
  /** Reads only these. A store may return more. */
  fields?: string[];
};

export interface Transaction {
  get<T>(collection: string, id: string): Promise<T | null>;
  /** All reads must happen before the first write (a Firestore rule). */
  set(collection: string, id: string, data: object): void;
}

export interface DocStore {
  get<T>(collection: string, id: string): Promise<T | null>;
  set(collection: string, id: string, data: object): Promise<void>;
  delete(collection: string, id: string): Promise<void>;
  list<T>(collection: string, options?: ListOptions): Promise<T[]>;
  count(collection: string, where?: Where[]): Promise<number>;
  transaction<R>(run: (tx: Transaction) => Promise<R>): Promise<R>;
}
