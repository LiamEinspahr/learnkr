import type { DailyNote } from "../DailyNotesPage";

export const testDailyNotes: DailyNote[] = [
  {
    id: 1,
    title: "First daily note",
    contentHtml:
      "<p>Today I reviewed <strong>particles</strong> and sentence connectors.</p>",
    contentText: "Today I reviewed particles and sentence connectors.",
    tags: ["grammar", "review"],
    createdAt: new Date(),
    lastModified: new Date(),
  },
];