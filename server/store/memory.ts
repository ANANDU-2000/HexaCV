/**
 * In-memory DocStore for tests and local runs (DATA_STORE=memory). It enforces
 * the Firestore rules that matter, so mistakes show up without an emulator.
 */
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

export function createMemoryStore(): DocStore {
  const collections = new Map<string, Map<string, Doc>>();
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
