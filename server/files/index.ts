/** Original uploads. Cloud Storage when live, memory locally. The server is the only reader. */
import { getStorage } from "firebase-admin/storage";
import { getFirebaseApp } from "../_core/firebaseAdmin";

export interface FileStore {
  put(path: string, bytes: Buffer, mimeType: string): Promise<void>;
  get(path: string): Promise<Buffer | null>;
  delete(path: string): Promise<void>;
}

const memory = new Map<string, Buffer>();

export const memoryFiles: FileStore = {
  async put(path, bytes) {
    memory.set(path, Buffer.from(bytes));
  },
  async get(path) {
    return memory.get(path) ?? null;
  },
  async delete(path) {
    memory.delete(path);
  },
};

function cloudFiles(): FileStore {
  const app = getFirebaseApp();
  const bucket = getStorage(app).bucket(
    process.env.FIREBASE_STORAGE_BUCKET || `${app.options.projectId}.firebasestorage.app`
  );
  return {
    async put(path, bytes, mimeType) {
      await bucket.file(path).save(bytes, { contentType: mimeType, resumable: false });
    },
    async get(path) {
      const file = bucket.file(path);
      const [exists] = await file.exists();
      return exists ? (await file.download())[0] : null;
    },
    async delete(path) {
      await bucket.file(path).delete({ ignoreNotFound: true });
    },
  };
}

export const getFileStore = (): FileStore => (process.env.DATA_STORE === "memory" ? memoryFiles : cloudFiles());
