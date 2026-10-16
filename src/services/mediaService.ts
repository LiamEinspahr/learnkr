import {
  deleteObject,
  getBytes,
  getDownloadURL,
  getMetadata,
  listAll,
  ref,
  uploadBytes,
} from "firebase/storage";
import { storage } from "../lib/firebase";

/* Flashcard media in Cloud Storage, under users/{uid}/media/{filename}.

Notes reference files by bare filename, the way Anki does, so a file name is its identity. Two
rules follow from that:
- uploading the same bytes under the same name again is a no-op (an Anki re-import costs nothing);
- uploading DIFFERENT bytes under a name that is taken stores them under a new name
  ("water-3f2a9c01.jpg") and returns it, so an existing card never silently changes picture.
Content is compared by SHA-1, stored on each file as custom metadata at upload. */

const CONTENT_TYPES: Record<string, string> = {
  aac: "audio/aac", avif: "image/avif", bmp: "image/bmp", flac: "audio/flac", gif: "image/gif",
  jpeg: "image/jpeg", jpg: "image/jpeg", m4a: "audio/mp4", mov: "video/quicktime", mp3: "audio/mpeg",
  mp4: "video/mp4", oga: "audio/ogg", ogg: "audio/ogg", ogv: "video/ogg", opus: "audio/ogg",
  png: "image/png", svg: "image/svg+xml", wav: "audio/wav", webm: "video/webm", webp: "image/webp",
};

function getExtension(name: string): string {
  const dot = name.lastIndexOf(".");

  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : "";
}

export function guessContentType(name: string): string {
  return CONTENT_TYPES[getExtension(name)] ?? "application/octet-stream";
}

/* Storage paths treat "/" as a folder separator; a filename must stay one object. */
export function normalizeMediaName(name: string): string {
  const cleaned = [...name.normalize("NFC")]
    .map((character) => (character === "/" || character === "\\" || character.charCodeAt(0) < 32 ? "_" : character))
    .join("")
    .trim();

  return cleaned === "" ? "file" : cleaned.slice(0, 200);
}

function mediaRef(userId: string, name: string) {
  return ref(storage, `users/${userId}/media/${name}`);
}

async function sha1Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-1", bytes as BufferSource);

  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function withSuffix(name: string, suffix: string): string {
  const dot = name.lastIndexOf(".");

  return dot > 0 ? `${name.slice(0, dot)}-${suffix}${name.slice(dot)}` : `${name}-${suffix}`;
}

async function getStoredSha1(userId: string, name: string): Promise<string | null | "missing"> {
  try {
    const metadata = await getMetadata(mediaRef(userId, name));

    return metadata.customMetadata?.sha1 ?? null;
  } catch (error) {
    if ((error as { code?: string }).code === "storage/object-not-found") {
      return "missing";
    }

    throw error;
  }
}

export type StoredMediaFile = {
  /* The name the file is stored under — usually the name given. */
  name: string;
  /* False when identical bytes were already stored under that name, so nothing was uploaded. */
  uploaded: boolean;
};

export async function uploadMediaFile(userId: string, requestedName: string, bytes: Uint8Array): Promise<StoredMediaFile> {
  const sha1 = await sha1Hex(bytes);
  const candidates = [normalizeMediaName(requestedName), withSuffix(normalizeMediaName(requestedName), sha1.slice(0, 8))];

  for (const name of candidates) {
    const stored = await getStoredSha1(userId, name);

    if (stored === sha1) {
      return { name, uploaded: false };
    }

    if (stored === "missing") {
      await uploadBytes(mediaRef(userId, name), bytes, {
        contentType: guessContentType(name),
        customMetadata: { sha1 },
      });
      urlCache.delete(`${userId}/${name}`);

      return { name, uploaded: true };
    }
  }

  /* Both the name and its content-suffixed variant hold different bytes — practically impossible
  (a SHA-1 prefix collision), but fall back to the full hash rather than overwrite. */
  const name = withSuffix(normalizeMediaName(requestedName), sha1);

  await uploadBytes(mediaRef(userId, name), bytes, { contentType: guessContentType(name), customMetadata: { sha1 } });

  return { name, uploaded: true };
}

const urlCache = new Map<string, Promise<string | null>>();

/* Download URLs carry their own access token, which is what lets the sandboxed card frame (which
cannot sign in) display them. Null for a missing file, so one bad reference cannot break a card. */
export function getMediaUrl(userId: string, name: string): Promise<string | null> {
  const key = `${userId}/${name}`;
  let cached = urlCache.get(key);

  if (!cached) {
    cached = getDownloadURL(mediaRef(userId, name)).catch(() => null);
    urlCache.set(key, cached);
  }

  return cached;
}

export async function getMediaUrls(userId: string, names: string[]): Promise<Map<string, string>> {
  const entries = await Promise.all(names.map(async (name) => [name, await getMediaUrl(userId, name)] as const));

  return new Map(entries.filter((entry): entry is readonly [string, string] => entry[1] !== null));
}

export async function downloadMediaFile(userId: string, name: string): Promise<Uint8Array | null> {
  try {
    return new Uint8Array(await getBytes(mediaRef(userId, name)));
  } catch {
    return null;
  }
}

export async function listMediaFiles(userId: string): Promise<string[]> {
  const result = await listAll(ref(storage, `users/${userId}/media`));

  return result.items.map((item) => item.name).sort();
}

export async function deleteMediaFiles(userId: string, names: string[]): Promise<void> {
  await Promise.all(names.map((name) => deleteObject(mediaRef(userId, name)).catch(() => undefined)));
  names.forEach((name) => urlCache.delete(`${userId}/${name}`));
}
