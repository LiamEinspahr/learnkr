import { Timestamp } from "firebase/firestore";

/* Firestore rejects any document over 1 MiB, on every billing plan. The size is not the JSON
length: Firestore counts it its own way (cloud.google.com/firestore/docs/storage-size), and this
follows those rules so a warning here means what the server will actually enforce:
- a string is its UTF-8 bytes plus one; a number, Date or Timestamp is 8; a boolean or null is 1;
- an array is the sum of its elements; a map is the sum of each key (UTF-8 bytes plus one) and value;
- a document is its name, plus its fields counted as a map, plus 32;
- a document's name is each path segment's UTF-8 bytes plus one, plus 16. */
export const FIRESTORE_MAXIMUM_DOCUMENT_BYTES = 1_048_576;

const encoder = new TextEncoder();

function getStringSize(value: string): number {
    return encoder.encode(value).length + 1;
}

export function getFirestoreValueSize(value: unknown): number {
    if (value === null || value === undefined || typeof value === "boolean") {
        return 1;
    }

    if (typeof value === "string") {
        return getStringSize(value);
    }

    if (typeof value === "number" || value instanceof Date || value instanceof Timestamp) {
        return 8;
    }

    if (Array.isArray(value)) {
        return value.reduce((total: number, item) => total + getFirestoreValueSize(item), 0);
    }

    if (typeof value === "object") {
        return Object.entries(value).reduce(
            (total, [key, item]) => (item === undefined ? total : total + getStringSize(key) + getFirestoreValueSize(item)),
            0
        );
    }

    return 0;
}

/* `pathSegments` is the document path below /documents, e.g. ["users", uid, "engineConfig", "current"]. */
export function getFirestoreDocumentSize(pathSegments: string[], data: object): number {
    const nameSize = pathSegments.reduce((total, segment) => total + getStringSize(segment), 16);

    return nameSize + getFirestoreValueSize(data) + 32;
}
