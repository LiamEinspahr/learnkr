import { Timestamp } from "firebase/firestore";

export function normalizeFirestoreDates<T>(value: T): T {
  if (value instanceof Timestamp) {
    return value.toDate() as T;
  }

  if (Array.isArray(value)) {
    return value.map(normalizeFirestoreDates) as T;
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        normalizeFirestoreDates(item),
      ])
    ) as T;
  }

  return value;
}