import { deleteDoc, doc, getDoc, terminate } from "firebase/firestore";
import { db } from "../../lib/firebase";
import {
    deleteNotesAndCards,
    ensureFlashcardDefaults,
    fetchFlashcardCollection,
    saveAnsweredCards,
    saveNotesAndCards,
} from "../../services/flashcardService";
import { fetchVocabularyWords, saveVocabularyWord } from "../../services/vocabularyService";
import { answerCard } from "../cycle/scheduling/AnswerCard";
import { createSchedulingContext } from "../cycle/scheduling/NextCardStates";
import { createDefaultDeckConfig, VOCABULARY_NOTETYPE_ID } from "../defaults/BuiltInFlashcardDefaults";
import {
    buildLegacyVocabularyMigration,
    buildVocabularyNote,
    getVocabularyCardId,
} from "../vocabulary/VocabularyFlashcards";

/* Integration test against the LOCAL Firestore emulator — never production. src/lib/firebase.ts
connects to the emulator whenever it is not running on the production hostname, and under Node
there is no hostname at all. Start it first:

    firebase emulators:start --only firestore

It replays the vocabulary page's flow: defaults, migration, reload, answer, edit, delete. */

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

const userId = `emulator-test-${Date.now()}`;

printSection("Defaults");

const empty = await fetchFlashcardCollection(userId);
check("a new user starts empty", empty.notetypes.length + empty.notes.length + empty.cards.length, 0);

const seeded = await ensureFlashcardDefaults(userId, empty);
const reloaded = await fetchFlashcardCollection(userId);
check("built-in notetypes are written", reloaded.notetypes.length, seeded.notetypes.length);
check("vocabulary notetype exists", reloaded.notetypes.some((notetype) => notetype.id === VOCABULARY_NOTETYPE_ID), true);
check("dates round-trip as Date", reloaded.notetypes[0].createdAt instanceof Date, true);
check("templates round-trip", reloaded.notetypes.find((notetype) => notetype.id === "basic-reversed")?.templates.length, 2);

const again = await ensureFlashcardDefaults(userId, reloaded);
check("ensuring defaults twice writes nothing new", again, reloaded);

printSection("Legacy migration (more than one batch)");

/* 600 words forces two batches through the 450-write cap. */
const now = new Date();
const legacyWords = Array.from({ length: 600 }, (_, index) => ({
    english: `word ${index}`,
    extraNotes: "",
    id: 1_700_000_000_000 + index,
    korean: `단어 ${index}`,
    lastModified: now,
    lastReviewed: index % 3 === 0 ? new Date(now.getTime() - 7 * 86_400_000) : null,
    nuance: "",
}));

for (const word of legacyWords.slice(0, 5)) {
    await saveVocabularyWord(userId, word);
}

const storedLegacy = await fetchVocabularyWords(userId);
check("legacy words readable through the old service", storedLegacy.length, 5);

const migration = buildLegacyVocabularyMigration(legacyWords, createDefaultDeckConfig(), now, 4);
await saveNotesAndCards(userId, migration.notes, migration.cards, migration.reviewLogEntries);

const afterMigration = await fetchFlashcardCollection(userId);
check("all notes written across batches", afterMigration.notes.length, 600);
check("all cards written across batches", afterMigration.cards.length, 600);
check("reviewed words became review cards", afterMigration.cards.filter((card) => card.state === "review").length, 200);
check("legacy list is left in place", (await fetchVocabularyWords(userId)).length, 5);

const seededCard = afterMigration.cards.find((card) => card.state === "review")!;
check("due dates round-trip as Date", seededCard.due instanceof Date, true);
check("null fields stay null", afterMigration.cards.find((card) => card.state === "new")?.due, null);

await saveNotesAndCards(userId, migration.notes, migration.cards, migration.reviewLogEntries);
check("re-running the migration does not duplicate", (await fetchFlashcardCollection(userId)).notes.length, 600);

printSection("Answer, edit, delete");

const context = createSchedulingContext(createDefaultDeckConfig(), new Date());
const answer = answerCard(seededCard, 3, context);
await saveAnsweredCards(userId, [answer]);

const answeredCard = (await fetchFlashcardCollection(userId)).cards.find((card) => card.id === seededCard.id)!;
check("answer persisted: reps", answeredCard.reps, seededCard.reps + 1);
check("answer persisted: due moved", answeredCard.due!.getTime() > seededCard.due!.getTime(), true);

const logSnapshot = await getDoc(doc(db, "users", userId, "flashcardReviewLog", answer.reviewLogEntry.id));
check("review log entry written with the card", logSnapshot.exists(), true);

const note = afterMigration.notes[0];
const edited = { ...note, fields: buildVocabularyNote(note.id, { english: "edited", extraNotes: "", korean: "수정", nuance: "" }, note.createdAt, note.modifiedAt).fields };
await saveNotesAndCards(userId, [edited], []);
check("edit persisted", (await fetchFlashcardCollection(userId)).notes.find((candidate) => candidate.id === note.id)?.fields.english, "edited");

await deleteNotesAndCards(userId, [note.id], [getVocabularyCardId(note.id)]);
const afterDelete = await fetchFlashcardCollection(userId);
check("note deleted", afterDelete.notes.some((candidate) => candidate.id === note.id), false);
check("card deleted", afterDelete.cards.some((candidate) => candidate.id === getVocabularyCardId(note.id)), false);
check("review history kept after delete", (await getDoc(doc(db, "users", userId, "flashcardReviewLog", answer.reviewLogEntry.id))).exists(), true);

/* Leave the emulator as it was found, apart from the throwaway user's documents. */
await deleteDoc(doc(db, "users", userId, "flashcardReviewLog", answer.reviewLogEntry.id));

console.log(`\nRan ${checkCount} checks.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} emulator check(s) failed.`);
}

console.log("All emulator checks passed.");

/* Closes the Firestore connection so Node can exit. */
await terminate(db);
