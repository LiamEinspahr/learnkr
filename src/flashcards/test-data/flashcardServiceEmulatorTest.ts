import { deleteApp, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import { connectFirestoreEmulator, deleteDoc, doc, getDoc, getFirestore, serverTimestamp, setDoc, terminate } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import {
    ensureFlashcardDefaults,
    fetchFlashcardCollection,
    getFlashcardCollection,
    resetFlashcardSession,
    saveFlashcardChanges,
    saveReviewAnswer,
    undoReviewAnswer,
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

/* Kept so a second client (another device, below) can sign in as the same user. */
const googleCredential = GoogleAuthProvider.credential(JSON.stringify({
    email: "lweinspahr@gmail.com",
    email_verified: true,
    sub: `emulator-test-${Date.now()}`,
}));
const credential = await signInWithCredential(auth, googleCredential);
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
await saveFlashcardChanges(userId, { cards: migration.cards, notes: migration.notes, reviewLogEntries: migration.reviewLogEntries });

const afterMigration = await fetchFlashcardCollection(userId);
check("all notes written across batches", afterMigration.notes.length, 600);
check("all cards written across batches", afterMigration.cards.length, 600);
check("reviewed words became review cards", afterMigration.cards.filter((card) => card.state === "review").length, 200);
check("legacy list is left in place", (await fetchVocabularyWords(userId)).length, 5);

const seededCard = afterMigration.cards.find((card) => card.state === "review")!;
check("due dates round-trip as Date", seededCard.due instanceof Date, true);
check("null fields stay null", afterMigration.cards.find((card) => card.state === "new")?.due, null);

const progress: Array<[number, number]> = [];

await saveFlashcardChanges(
    userId,
    { cards: migration.cards, notes: migration.notes, reviewLogEntries: migration.reviewLogEntries },
    { onProgress: (written, total) => progress.push([written, total]) }
);
check("re-running the migration does not duplicate", (await fetchFlashcardCollection(userId)).notes.length, 600);

const migrationWrites = migration.notes.length + migration.cards.length + migration.reviewLogEntries.length;

check("progress is reported once per batch", progress.length, Math.ceil(migrationWrites / 450));
check("progress ends at the total", JSON.stringify(progress[progress.length - 1]), JSON.stringify([migrationWrites, migrationWrites]));

printSection("Answer, edit, delete");

const context = createSchedulingContext(createDefaultDeckConfig(), new Date());
const answer = answerCard(seededCard, 3, context);
await saveFlashcardChanges(userId, { cards: [answer.card], reviewLogEntries: [answer.reviewLogEntry] });

const answeredCard = (await fetchFlashcardCollection(userId)).cards.find((card) => card.id === seededCard.id)!;
check("answer persisted: reps", answeredCard.reps, seededCard.reps + 1);
check("answer persisted: due moved", answeredCard.due!.getTime() > seededCard.due!.getTime(), true);

const logSnapshot = await getDoc(doc(db, "users", userId, "flashcardReviewLog", answer.reviewLogEntry.id));
check("review log entry written with the card", logSnapshot.exists(), true);

const note = afterMigration.notes[0];
const edited = { ...note, fields: buildVocabularyNote(note.id, { english: "edited", extraNotes: "", korean: "수정", nuance: "" }, note.createdAt, note.modifiedAt).fields };
await saveFlashcardChanges(userId, { notes: [edited] });
check("edit persisted", (await fetchFlashcardCollection(userId)).notes.find((candidate) => candidate.id === note.id)?.fields.english, "edited");

await saveFlashcardChanges(userId, { deletedCardIds: [getVocabularyCardId(note.id)], deletedNoteIds: [note.id] });
const afterDelete = await fetchFlashcardCollection(userId);
check("note deleted", afterDelete.notes.some((candidate) => candidate.id === note.id), false);
check("card deleted", afterDelete.cards.some((candidate) => candidate.id === getVocabularyCardId(note.id)), false);
check("review history kept after delete", (await getDoc(doc(db, "users", userId, "flashcardReviewLog", answer.reviewLogEntry.id))).exists(), true);

printSection("Review answer and undo");

{
    const reviewCard = afterMigration.cards.find((candidate) => candidate.state === "new")!;
    const deck = afterMigration.decks.find((candidate) => candidate.id === reviewCard.deckId) ?? (await fetchFlashcardCollection(userId)).decks[0];
    const reviewAnswer = answerCard(reviewCard, 3, createSchedulingContext(createDefaultDeckConfig(), new Date()));
    const countedDeck = { ...deck, dailyCounts: { newCards: 1, reviews: 0, studyDayStart: new Date(2026, 0, 1) } };
    const logRef = doc(db, "users", userId, "flashcardReviewLog", reviewAnswer.reviewLogEntry.id);
    const storedCard = async () => (await fetchFlashcardCollection(userId)).cards.find((candidate) => candidate.id === reviewCard.id);
    const storedDeckCounts = async () => (await fetchFlashcardCollection(userId)).decks.find((candidate) => candidate.id === deck.id)?.dailyCounts?.newCards ?? 0;

    await saveReviewAnswer(userId, reviewAnswer.card, reviewAnswer.reviewLogEntry, [countedDeck]);
    check("answer saves the card", (await storedCard())?.reps, reviewCard.reps + 1);
    check("answer saves its log entry", (await getDoc(logRef)).exists(), true);
    check("answer saves the deck counters", await storedDeckCounts(), 1);

    await undoReviewAnswer(userId, reviewCard, reviewAnswer.reviewLogEntry.id, [deck]);
    check("undo restores the card", (await storedCard())?.reps, reviewCard.reps);
    check("undo removes the log entry", (await getDoc(logRef)).exists(), false);
    check("undo restores the deck counters", await storedDeckCounts(), deck.dailyCounts?.newCards ?? 0);
}

printSection("Session copy");

const firstLoad = await getFlashcardCollection(userId);
check("session load has the collection", firstLoad.notes.length, 599);
check("second call returns the same copy without reading again", await getFlashcardCollection(userId), firstLoad);

const sessionNote = buildVocabularyNote("session-note", { english: "session", extraNotes: "", korean: "세션", nuance: "" }, new Date(), new Date());
await saveFlashcardChanges(userId, { notes: [sessionNote] });
check("a write appears in the session copy at once", (await getFlashcardCollection(userId)).notes.some((candidate) => candidate.id === "session-note"), true);
check("the session copy is a new object after a write", (await getFlashcardCollection(userId)) !== firstLoad, true);

await saveFlashcardChanges(userId, { deletedNoteIds: ["session-note"] });
check("a delete leaves the session copy at once", (await getFlashcardCollection(userId)).notes.some((candidate) => candidate.id === "session-note"), false);

const refreshed = await getFlashcardCollection(userId, { forceFullRefresh: true });
check("a forced refresh re-reads from the server", refreshed !== (await fetchFlashcardCollection(userId)) && refreshed.notes.length, 599);

const stamped = await getDoc(doc(db, "users", userId, "flashcardNotes", afterMigration.notes[1].id));
check("every write carries a server sync stamp", stamped.data()?.syncStamp !== undefined, true);

printSection("Writes while the collection is loading");

{
    /* A Refresh reads everything; a save that lands while it is running must still be in the
    session copy the refresh leaves behind. The service does nothing special for this: it holds
    because Firestore's client applies its own writes to every read it returns, even a server read
    that started before the write. These checks pin that down, since the session copy relies on it
    (a probe confirmed the save does finish mid-refresh here, so the race is really exercised). */
    const duringLoad = buildVocabularyNote("during-load", { english: "during", extraNotes: "", korean: "중", nuance: "" }, new Date(), new Date());
    const refresh = getFlashcardCollection(userId, { forceFullRefresh: true });

    await saveFlashcardChanges(userId, { notes: [duringLoad] });
    await refresh;
    check("a save during a refresh survives it", await hasSessionNoteAsync("during-load"), true);

    /* Two refreshes at once: whichever finishes last, the session ends on the newer one. */
    const lateNote = buildVocabularyNote("between-loads", { english: "between", extraNotes: "", korean: "사이", nuance: "" }, new Date(), new Date());
    const older = getFlashcardCollection(userId, { forceFullRefresh: true });

    await saveFlashcardChanges(userId, { notes: [lateNote] });
    const newer = getFlashcardCollection(userId, { forceFullRefresh: true });

    await Promise.all([older, newer]);
    check("overlapping refreshes keep the later write", await hasSessionNoteAsync("between-loads"), true);
    check("the older refresh's caller gets the current copy", (await older).notes.some((candidate) => candidate.id === "between-loads"), true);

    const deleteDuring = getFlashcardCollection(userId, { forceFullRefresh: true });

    await saveFlashcardChanges(userId, { deletedNoteIds: ["during-load", "between-loads"] });
    await deleteDuring;
    check("a delete during a refresh survives it", (await hasSessionNoteAsync("during-load")) || (await hasSessionNoteAsync("between-loads")), false);
}

async function hasSessionNoteAsync(id: string): Promise<boolean> {
    return (await getFlashcardCollection(userId)).notes.some((candidate) => candidate.id === id);
}

printSection("Incremental sync between visits");

{
    /* The app keeps its sync state in localStorage, which Node lacks; without it every visit is a
    full read and the incremental path never runs. */
    const storage = new Map<string, string>();
    const globals = globalThis as unknown as { window?: unknown };

    globals.window = {
        localStorage: {
            getItem: (key: string) => storage.get(key) ?? null,
            setItem: (key: string, value: string) => { storage.set(key, value); },
        },
    };

    /* "Another device": a separate Firebase client, signed in as the same user, so its writes are
    not in this client's cache and can only arrive through the sync query. Stamped by the server,
    as the app stamps them. */
    const otherApp = initializeApp(db.app.options, "other-device");
    const otherAuth = getAuth(otherApp);
    const otherDb = getFirestore(otherApp);

    connectAuthEmulator(otherAuth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(otherDb, "127.0.0.1", 8080);
    check("other device is the same user", (await signInWithCredential(otherAuth, googleCredential)).user.uid, userId);

    const writeFromOtherDevice = (id: string) => {
        const other = buildVocabularyNote(id, { english: id, extraNotes: "", korean: "다른", nuance: "" }, new Date(), new Date());

        return setDoc(doc(otherDb, "users", userId, "flashcardNotes", id), { ...other, syncStamp: serverTimestamp() });
    };
    const lastFullSyncMs = () => (JSON.parse([...storage.values()][0] ?? "{}") as { lastFullSyncMs?: number }).lastFullSyncMs;
    const hasNote = (collection: { notes: { id: string }[] }, id: string) => collection.notes.some((candidate) => candidate.id === id);
    const realNow = Date.now;

    /* This device's clock runs two hours fast. Server stamps are unaffected. */
    Date.now = () => realNow() + 2 * 60 * 60 * 1000;

    try {
        resetFlashcardSession();
        const firstVisit = await getFlashcardCollection(userId);
        const firstFullSync = lastFullSyncMs();

        await writeFromOtherDevice("other-device-1");
        resetFlashcardSession();
        const secondVisit = await getFlashcardCollection(userId);

        check("second visit was incremental", lastFullSyncMs(), firstFullSync);
        check("a fast device clock does not hide another device's write", hasNote(secondVisit, "other-device-1"), true);
        check("every earlier note is still there, read from the cache", secondVisit.notes.length, firstVisit.notes.length + 1);

        /* Another device writes, then this one does. This device's own later write must not
        carry the next visit past the other device's earlier one. */
        await writeFromOtherDevice("other-device-2");
        const ownNote = buildVocabularyNote("own-device", { english: "own", extraNotes: "", korean: "내", nuance: "" }, new Date(), new Date());

        await saveFlashcardChanges(userId, { notes: [ownNote] });
        resetFlashcardSession();
        const thirdVisit = await getFlashcardCollection(userId);

        check("third visit was incremental", lastFullSyncMs(), firstFullSync);
        check("another device's write before this one's is seen", hasNote(thirdVisit, "other-device-2"), true);
        check("this device's own write is seen", hasNote(thirdVisit, "own-device"), true);
    } finally {
        Date.now = realNow;
        delete globals.window;
        resetFlashcardSession();
        await terminate(otherDb);
        await deleteApp(otherApp);
    }

    await saveFlashcardChanges(userId, { deletedNoteIds: ["other-device-1", "other-device-2", "own-device"] });
}

/* Leave the emulator as it was found, apart from the throwaway user's documents. */
await deleteDoc(doc(db, "users", userId, "flashcardReviewLog", answer.reviewLogEntry.id));

console.log(`\nRan ${checkCount} checks.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} emulator check(s) failed.`);
}

console.log("All emulator checks passed.");

/* Closes the Firestore connection so Node can exit. */
await terminate(db);
