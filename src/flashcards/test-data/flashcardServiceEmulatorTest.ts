import { GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import { deleteDoc, doc, getDoc, setDoc, terminate } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import {
    deleteNotesAndCards,
    ensureFlashcardDefaults,
    fetchFlashcardCollection,
    getFlashcardCollection,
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

/* Integration test against the LOCAL Firestore + Auth emulators — never production.
src/lib/firebase.ts connects to the emulators whenever it is not running on the production
hostname, and under Node there is no hostname at all. Run it with:

    firebase emulators:exec --only firestore,auth "npm run flashcards:test:emulator"

The emulator enforces firestore.rules, so the test signs in the way the app does (the Auth
emulator accepts an unsigned Google credential) and also checks that another user's data is
refused. It then replays the vocabulary page's flow: defaults, migration, reload, answer, edit,
delete. */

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

const credential = await signInWithCredential(
    auth,
    GoogleAuthProvider.credential(JSON.stringify({
        email: "lweinspahr@gmail.com",
        email_verified: true,
        sub: `emulator-test-${Date.now()}`,
    }))
);
const userId = credential.user.uid;

printSection("Security rules");

let otherUserRefused = false;

try {
    await setDoc(doc(db, "users", "someone-else", "flashcardNotes", "x"), { probe: true });
} catch {
    otherUserRefused = true;
}

check("writing another user's data is refused", otherUserRefused, true);

let topLevelRefused = false;

try {
    await setDoc(doc(db, "notes", "x"), { probe: true });
} catch {
    topLevelRefused = true;
}

check("writing outside users/ is refused", topLevelRefused, true);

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

printSection("Session copy");

const firstLoad = await getFlashcardCollection(userId);
check("session load has the collection", firstLoad.notes.length, 599);
check("second call returns the same copy without reading again", await getFlashcardCollection(userId), firstLoad);

const sessionNote = buildVocabularyNote("session-note", { english: "session", extraNotes: "", korean: "세션", nuance: "" }, new Date(), new Date());
await saveNotesAndCards(userId, [sessionNote], []);
check("a write appears in the session copy at once", (await getFlashcardCollection(userId)).notes.some((candidate) => candidate.id === "session-note"), true);
check("the session copy is a new object after a write", (await getFlashcardCollection(userId)) !== firstLoad, true);

await deleteNotesAndCards(userId, ["session-note"], []);
check("a delete leaves the session copy at once", (await getFlashcardCollection(userId)).notes.some((candidate) => candidate.id === "session-note"), false);

const refreshed = await getFlashcardCollection(userId, { forceFullRefresh: true });
check("a forced refresh re-reads from the server", refreshed !== (await fetchFlashcardCollection(userId)) && refreshed.notes.length, 599);

const stamped = await getDoc(doc(db, "users", userId, "flashcardNotes", afterMigration.notes[1].id));
check("every write carries a server sync stamp", stamped.data()?.syncStamp !== undefined, true);

/* Leave the emulator as it was found, apart from the throwaway user's documents. */
await deleteDoc(doc(db, "users", userId, "flashcardReviewLog", answer.reviewLogEntry.id));

console.log(`\nRan ${checkCount} checks.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} emulator check(s) failed.`);
}

console.log("All emulator checks passed.");

/* Closes the Firestore connection so Node can exit. */
await terminate(db);
