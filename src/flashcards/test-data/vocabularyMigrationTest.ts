import { createDefaultDeckConfig } from "../defaults/BuiltInFlashcardDefaults";
import {
    buildLegacyVocabularyMigration,
    getLegacyReviewExpiryDate,
    toVocabularyRow,
} from "../vocabulary/VocabularyFlashcards";
import type { VocabWord } from "../../types/VocabWord";

let failureCount = 0;
let checkCount = 0;

function check(label: string, actual: unknown, expected: unknown): void {
    checkCount += 1;

    if (actual !== expected) {
        failureCount += 1;
        console.log(`  FAIL  ${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    }
}

function printSection(title: string): void {
    console.log(`\n////////////${title}/////////////`);
}

const now = new Date(2026, 9, 14, 15);
const deckConfig = createDefaultDeckConfig();

function word(id: number, lastReviewed: Date | null): VocabWord {
    return {
        english: `english ${id}`,
        extraNotes: "",
        id,
        korean: `korean ${id}`,
        lastModified: new Date(2026, 8, 1),
        lastReviewed,
        nuance: id === 3 ? "formal" : "",
    };
}

const words = [
    word(1_760_000_000_300, new Date(2026, 8, 20, 10)), // reviewed 3.5 weeks ago: still current
    word(1_760_000_000_100, null), // never reviewed
    word(1_760_000_000_200, new Date(2026, 5, 1, 10)), // reviewed over two months ago: lapsed
];

const migration = buildLegacyVocabularyMigration(words, deckConfig, now, 4);

printSection("Shape");

check("one note per word", migration.notes.length, 3);
check("one card per word", migration.cards.length, 3);
check("note id is the old word id", migration.notes.some((note) => note.id === "1760000000100"), true);
check("fields carried over", migration.notes.find((note) => note.id === "1760000000300")?.fields.korean, "korean 1760000000300");
check("lastModified carried over", migration.notes[0].modifiedAt.getTime(), new Date(2026, 8, 1).getTime());

printSection("Scheduling");

const cardFor = (id: number) => migration.cards.find((card) => card.noteId === String(id))!;
const current = cardFor(1_760_000_000_300);
const never = cardFor(1_760_000_000_100);
const lapsed = cardFor(1_760_000_000_200);

check("never reviewed → new", never.state, "new");
check("lapsed → new", lapsed.state, "new");
check("current review → review card", current.state, "review");
check("due where the old stamp would have expired", current.due?.getDate(), getLegacyReviewExpiryDate(new Date(2026, 8, 20, 10)).getDate());
check("due on a study-day boundary", current.due?.getHours(), 4);
check("last review preserved", current.lastReviewedAt?.getTime(), new Date(2026, 8, 20, 10).getTime());
check("interval is the old window (≈2 months)", current.intervalDays >= 59 && current.intervalDays <= 62, true);
check("seeded stability is the interval at 0.9 retention", Math.round(current.stability ?? 0), current.intervalDays);
check("new cards are ordered by when words were added", `${never.position},${lapsed.position}`, "1,2");

printSection("History");

check("only the seeded card gets a log entry", migration.reviewLogEntries.length, 1);
check("seeding is logged as manual, not as an answer", migration.reviewLogEntries[0].kind, "manual");
check("no rating is invented", migration.reviewLogEntries[0].rating, null);

printSection("Idempotence");

const again = buildLegacyVocabularyMigration(words, deckConfig, now, 4);
check("same note ids on a re-run", again.notes.map((note) => note.id).join(), migration.notes.map((note) => note.id).join());
check("same card ids on a re-run", again.cards.map((card) => card.id).join(), migration.cards.map((card) => card.id).join());

printSection("Table rows");

const currentNote = migration.notes.find((note) => note.id === "1760000000300")!;
const neverNote = migration.notes.find((note) => note.id === "1760000000100")!;
check("scheduled word does not need review", toVocabularyRow(currentNote, current, now).needsReview, false);
check("new word needs review", toVocabularyRow(neverNote, never, now).needsReview, true);
check("a missing card reads as needing review", toVocabularyRow(neverNote, null, now).needsReview, true);
check("row id is the note id", toVocabularyRow(neverNote, never, now).id, "1760000000100");

console.log(`\nRan ${checkCount} checks.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} vocabulary migration check(s) failed.`);
}

console.log("All vocabulary migration checks passed.");
