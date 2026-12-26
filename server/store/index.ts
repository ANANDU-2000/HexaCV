import { getFirebaseApp } from "../_core/firebaseAdmin";
import { createFirestoreStore } from "./firestore";
import { createMemoryStore } from "./memory";
import type { DocStore } from "./types";

export type { DocStore, ListOptions, Transaction, Where } from "./types";

let store: DocStore | null = null;

/**
 * Firestore unless DATA_STORE=memory is set on purpose. There is no silent
 * fallback: if Firestore is unreachable, the request fails.
 */
export function getStore(): DocStore {
  if (!store) {
    if (process.env.DATA_STORE === "memory") {
      if (process.env.NODE_ENV === "production") {
        throw new Error("DATA_STORE=memory is not allowed in production");
      }
      store = createMemoryStore(process.env.LOCAL_STORE_FILE);
    } else {
      store = createFirestoreStore(getFirebaseApp());
    }
  }
  return store;
}

/** Fresh, empty store between tests. */
export function resetStoreForTests(): void {
  store = createMemoryStore();
}
