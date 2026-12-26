/**
 * In-memory DocStore for tests and local runs (DATA_STORE=memory). It enforces
 * the Firestore rules that matter, so mistakes show up without an emulator.
 * A local run can name a file so its data survives a restart.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { DocStore, ListOptions, Transaction, Where } from "./types";

type Doc = Record<string, unknown>;

function assertDocId(collection: string, id: string): void {
  if (typeof id !== "string" || !id || id.includes("/")) {
    throw new Error(`Invalid document id for ${collection}: ${String(id)}`);
  }
}

/** Deep copy that drops `undefined` fields, as the Firestore adapter does. */
function copy<T>(value: T): T {
  if (Array.isArray(value)) return value.map(copy) as T;
  if (value instanceof Date) return new Date(value.getTime()) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, copy(v)])
    ) as T;
  }
  return value;
}

function comparable(value: unknown): unknown {
  return value instanceof Date ? value.getTime() : value;
}

function matches(doc: Doc, where: Where[]): boolean {
  return where.every(([field, op, value]) => {
    const actual = comparable(doc[field]);
    const expected = comparable(value);
    if (op === "==") return actual === expected;
    return actual != null && (actual as number) >= (expected as number);
  });
}

type Saved = [string, [string, Doc][]][];

/** JSON has no dates, so they are tagged on the way out and rebuilt on the way in. */
function load(file: string): Map<string, Map<string, Doc>> {
  if (!existsSync(file)) return new Map();
  try {
    const saved = JSON.parse(readFileSync(file, "utf8"), (_, v) =>
      v && typeof v === "object" && typeof v.$date === "string" ? new Date(v.$date) : v
    ) as Saved;
    return new Map(saved.map(([name, rows]) => [name, new Map(rows)]));
  } catch (error) {
    console.warn(`[store] could not read ${file}, starting empty:`, (error as Error).message);
    return new Map();
  }
}

function save(file: string, collections: Map<string, Map<string, Doc>>): void {
  const saved: Saved = Array.from(collections, ([name, rows]) => [name, Array.from(rows)]);
  const json = JSON.stringify(saved, function (this: Doc, key, value) {
    // `value` is already a string for a Date; the original is still on the holder.
    return this[key] instanceof Date ? { $date: value } : value;
  });
  try {
    mkdirSync(dirname(file), { recursive: true });
    // Written aside and renamed, so a stopped server never leaves half a file.
    writeFileSync(`${file}.tmp`, json);
    renameSync(`${file}.tmp`, file);
  } catch (error) {
    console.warn(`[store] could not save ${file}:`, (error as Error).message);
  }
}

export function createMemoryStore(file?: string): DocStore {
  const collections = file ? load(file) : new Map<string, Map<string, Doc>>();
  let pending: ReturnType<typeof setTimeout> | undefined;
  /** Writes come in bursts, so one save covers them. */
  const changed = () => {
    if (!file || pending) return;
    pending = setTimeout(() => {
      pending = undefined;
      save(file, collections);
    }, 200);
  };
  let queue: Promise<unknown> = Promise.resolve();

  const docs = (collection: string) => {
    let found = collections.get(collection);
    if (!found) {
      found = new Map();
      collections.set(collection, found);
    }
    return found;
  };

  const read = <T>(collection: string, id: string): T | null => {
    assertDocId(collection, id);
    const doc = docs(collection).get(id);
    return doc ? (copy(doc) as T) : null;
  };

  const write = (collection: string, id: string, data: object) => {
    assertDocId(collection, id);
    docs(collection).set(id, copy(data) as Doc);
    changed();
  };

  const query = (collection: string, options: ListOptions = {}) => {
    let rows = Array.from(docs(collection).values()).filter(doc =>
      matches(doc, options.where ?? [])
    );
    if (options.orderBy) {
      const [field, direction] = options.orderBy;
      const sign = direction === "asc" ? 1 : -1;
      rows = rows.sort((a, b) => {
        const x = comparable(a[field]) as number | string;
        const y = comparable(b[field]) as number | string;
        return x === y ? 0 : x > y ? sign : -sign;
      });
    }
    return options.limit ? rows.slice(0, options.limit) : rows;
  };

  return {
    async get<T>(collection: string, id: string) {
      return read<T>(collection, id);
    },
    async set(collection, id, data) {
      write(collection, id, data);
    },
    async delete(collection, id) {
      assertDocId(collection, id);
      docs(collection).delete(id);
      changed();
    },
    async list<T>(collection: string, options?: ListOptions) {
      return query(collection, options).map(copy) as T[];
    },
    async count(collection, where) {
      return query(collection, { where }).length;
    },
    transaction<R>(run: (tx: Transaction) => Promise<R>): Promise<R> {
      // One at a time, and writes apply only if the whole callback succeeds.
      const result = queue.then(async () => {
        const writes: Array<() => void> = [];
        const value = await run({
          async get<T>(collection: string, id: string) {
            if (writes.length) {
              throw new Error("Transaction reads must come before writes");
            }
            return read<T>(collection, id);
          },
          set(collection, id, data) {
            assertDocId(collection, id);
            const snapshot = copy(data);
            writes.push(() => write(collection, id, snapshot));
          },
        });
        writes.forEach(apply => apply());
        return value;
      });
      queue = result.catch(() => undefined);
      return result;
    },
  };
}
