import { readAnkiCollection } from "./AnkiCollectionReader";
import type { AnkiCollection } from "./AnkiCollectionReader";
import { loadAnkiProtobufCodec } from "./AnkiProtobuf";
import { openAnkiDatabase } from "./AnkiSqlite";
import { readZip } from "./AnkiZip";
import { decodeZstd } from "./AnkiZstd";

/* Opens an .apkg (deck package) or .colpkg (whole-collection package).

  modern (Anki 2.1.50+): meta = PackageMetadata{version: 3}; collection.anki21b = zstd(SQLite);
                         media = zstd(MediaEntries protobuf); files "0".."N" = zstd(file bytes)
  legacy:                collection.anki21 or collection.anki2 (schema 11); media = JSON
                         {"0": "name.jpg"}; files "0".."N" stored as-is

A modern package also contains a dummy collection.anki2 for old clients; the meta version decides
which one is real. */

export type AnkiPackage = {
    collection: AnkiCollection;
    isModern: boolean;
    /* Names of all media files in the package. */
    mediaNames: string[];
    readMedia: (name: string) => Promise<Uint8Array | null>;
};

const LATEST_PACKAGE_VERSION = 3;

export async function readAnkiPackage(bytes: Uint8Array): Promise<AnkiPackage> {
    const zip = readZip(bytes);
    const codec = await loadAnkiProtobufCodec();
    let version = 1;

    if (zip.has("meta")) {
        const meta = await zip.read("meta");

        version = Number(codec.decode("packageMetadata", meta).version ?? 1) || 1;
    }

    let collectionBytes: Uint8Array | null;
    const isModern = version >= LATEST_PACKAGE_VERSION && zip.has("collection.anki21b");

    if (isModern) {
        collectionBytes = decodeZstd((await zip.read("collection.anki21b"))!);
    } else {
        collectionBytes = (await zip.read("collection.anki21")) ?? (await zip.read("collection.anki2"));
    }

    if (!collectionBytes) {
        throw new Error("This file does not contain an Anki collection.");
    }

    const entryForName = new Map<string, string>();
    const mediaFile = await zip.read("media");

    if (mediaFile) {
        if (isModern) {
            const entries = (codec.decode("mediaEntries", decodeZstd(mediaFile)).entries ?? []) as Array<Record<string, unknown>>;

            entries.forEach((entry, index) => {
                const zipName = entry.legacy_zip_filename !== undefined && entry.legacy_zip_filename !== null && Number(entry.legacy_zip_filename) !== 0
                    ? String(entry.legacy_zip_filename)
                    : String(index);

                entryForName.set(String(entry.name), zipName);
            });
        } else {
            try {
                const map = JSON.parse(new TextDecoder().decode(mediaFile) || "{}") as Record<string, string>;

                for (const [zipName, name] of Object.entries(map)) {
                    entryForName.set(name, zipName);
                }
            } catch {
                /* A damaged media list means no media, not a failed import. */
            }
        }
    }

    const database = await openAnkiDatabase(collectionBytes);

    try {
        return {
            collection: readAnkiCollection(database, codec),
            isModern,
            mediaNames: [...entryForName.keys()],
            readMedia: async (name) => {
                const zipName = entryForName.get(name);

                if (zipName === undefined) {
                    return null;
                }

                const data = await zip.read(zipName);

                if (!data) {
                    return null;
                }

                return isModern ? decodeZstd(data) : data;
            },
        };
    } finally {
        database.close();
    }
}
