/** The CV files a person uploaded, kept exactly as they were. */
import { randomUUID } from "crypto";
import { getFileStore } from "../files";
import { getStore } from "../store";

const CV_FILES = "cvFiles";
/** Older uploads beyond this many are removed. */
export const MAX_CV_FILES = 5;

export type CvFile = {
  id: string;
  userId: string;
  name: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
};

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
};

const pathOf = (file: Pick<CvFile, "userId" | "id">) => `cv/${file.userId}/${file.id}`;

export async function listCvFiles(userId: string): Promise<CvFile[]> {
  const rows = await getStore().list<CvFile>(CV_FILES, { where: [["userId", "==", userId]] });
  return rows.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
}

export async function keepCvFile(userId: string, name: string, extension: string, bytes: Buffer): Promise<CvFile> {
  const file: CvFile = {
    id: randomUUID().replace(/-/g, ""),
    userId,
    name: name.slice(0, 200),
    mimeType: MIME[extension] ?? "application/octet-stream",
    size: bytes.length,
    uploadedAt: new Date().toISOString(),
  };
  await getFileStore().put(pathOf(file), bytes, file.mimeType);
  await getStore().set(CV_FILES, file.id, file);
  for (const old of (await listCvFiles(userId)).slice(MAX_CV_FILES)) await removeCvFile(userId, old.id);
  return file;
}

export async function readCvFile(userId: string, id: string): Promise<{ file: CvFile; bytes: Buffer } | null> {
  const file = await getStore().get<CvFile>(CV_FILES, id);
  if (!file || file.userId !== userId) return null;
  const bytes = await getFileStore().get(pathOf(file));
  return bytes ? { file, bytes } : null;
}

export async function removeCvFile(userId: string, id: string): Promise<void> {
  const file = await getStore().get<CvFile>(CV_FILES, id);
  if (!file || file.userId !== userId) return;
  await getFileStore().delete(pathOf(file));
  await getStore().delete(CV_FILES, id);
}
