/** Firestore adapter (Admin SDK, so security rules do not apply to the server). */
import type { App } from "firebase-admin/app";
import {
  getFirestore,
  Timestamp,
  type Query,
} from "firebase-admin/firestore";
import type { DocStore, ListOptions, Transaction, Where } from "./types";

/** Firestore returns Timestamps; the rest of the server works with Dates. */
function revive<T>(value: unknown): T {
  if (value instanceof Timestamp) return value.toDate() as T;
  if (Array.isArray(value)) return value.map(revive) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, revive(v)])
    ) as T;
  }
  return value as T;
}

export function createFirestoreStore(app: App): DocStore {
  const db = getFirestore(app);
  db.settings({ ignoreUndefinedProperties: true });

  const ref = (collection: string, id: string) =>
    db.collection(collection).doc(id);

  const query = (collection: string, options: ListOptions = {}): Query => {
    let q: Query = db.collection(collection);
    for (const [field, op, value] of options.where ?? []) {
      q = q.where(field, op, value);
    }
    if (options.orderBy) q = q.orderBy(...options.orderBy);
    if (options.limit) q = q.limit(options.limit);
    if (options.fields) q = q.select(...options.fields);
    return q;
  };

  return {
    async get<T>(collection: string, id: string) {
      const snap = await ref(collection, id).get();
      return snap.exists ? revive<T>(snap.data()) : null;
    },
    async set(collection, id, data) {
      await ref(collection, id).set({ ...data });
    },
    async delete(collection, id) {
      await ref(collection, id).delete();
    },
    async list<T>(collection: string, options?: ListOptions) {
      const snap = await query(collection, options).get();
      return snap.docs.map(doc => revive<T>(doc.data()));
    },
    async count(collection: string, where?: Where[]) {
      const snap = await query(collection, { where }).count().get();
      return snap.data().count;
    },
    transaction<R>(run: (tx: Transaction) => Promise<R>) {
      return db.runTransaction(tx =>
        run({
          async get<T>(collection: string, id: string) {
            const snap = await tx.get(ref(collection, id));
            return snap.exists ? revive<T>(snap.data()) : null;
          },
          set(collection, id, data) {
            tx.set(ref(collection, id), { ...data });
          },
        })
      );
    },
  };
}
