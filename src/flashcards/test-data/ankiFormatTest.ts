import { decompress } from "fzstd";
import { buildAnkiExport, deriveGuid, toAnkiId } from "../anki/AnkiExportMapping";
import { ankiDayToDate, buildAnkiImportPlan, mapDeckId } from "../anki/AnkiImportMapping";
import type { AnkiCollection } from "../anki/AnkiCollectionReader";
import { extractMediaReferences, renameMediaReferences } from "../anki/AnkiMediaReferences";
import { readZip, writeZip } from "../anki/AnkiZip";
import { encodeZstdUncompressed } from "../anki/AnkiZstd";
import { createBuiltInNotetypes, createDefaultDeckConfigs, createDefaultDecks } from "../defaults/BuiltInFlashcardDefaults";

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

printSection("Zstd frames");

const sample = new TextEncoder().encode("한국어 ".repeat(60_000)); // ~600 KB: several 128 KiB blocks
const framed = encodeZstdUncompressed(sample);
check("raw-block frame decodes with fzstd", new TextDecoder().decode(decompress(framed)) === new TextDecoder().decode(sample), true);
check("empty input still makes a valid frame", decompress(encodeZstdUncompressed(new Uint8Array(0))).length, 0);

printSection("Zip");

const zipped = await writeZip([
    { data: new TextEncoder().encode("hello"), name: "a.txt" },
    { data: framed, name: "0", store: true },
    { data: new TextEncoder().encode("물"), name: "한글 이름.txt" },
]);
const zip = readZip(zipped);
check("names survive", zip.names().join("|"), "a.txt|0|한글 이름.txt");
check("deflated entry round-trips", new TextDecoder().decode((await zip.read("a.txt"))!), "hello");
check("stored entry round-trips", (await zip.read("0"))!.length, framed.length);
check("UTF-8 names", new TextDecoder().decode((await zip.read("한글 이름.txt"))!), "물");
check("missing entry is null", await zip.read("nope"), null);

printSection("Media references");

const html = `<img src="Face Shape.jpg" alt="x"> <img src='b.png'> <img src=c.gif> [sound:d.mp3] <img src="https://e.com/f.jpg"> <img src="a&amp;b.png">`;
check("all local references found", extractMediaReferences(html).sort().join("|"), "Face Shape.jpg|a&b.png|b.png|c.gif|d.mp3");
check("rename sound and attribute", renameMediaReferences(`[sound:d.mp3]<img src="b.png">`, new Map([["d.mp3", "d-1.mp3"], ["b.png", "b-2.png"]])), `[sound:d-1.mp3]<img src="b-2.png">`);
check("rename leaves other text alone", renameMediaReferences("b.png is a file", new Map([["b.png", "x.png"]])), "b.png is a file");

printSection("Day numbers");

/* A real Anki collection created 2025-01-14 (crt 1736848800) was on day 638 on 2026-10-14. */
const dayDate = ankiDayToDate(1736848800, 638);
check("Anki day 638 is 2026-10-14", `${dayDate.getFullYear()}-${dayDate.getMonth() + 1}-${dayDate.getDate()}`, "2026-10-14");
check("due dates land at the rollover hour", dayDate.getHours(), 4);

printSection("Ids");

check("anki ids come back", toAnkiId("anki-1749018145989"), 1749018145989);
check("numeric ids pass through", toAnkiId("1760000000000"), 1760000000000);
check("other ids hash stably", toAnkiId("learnkr-vocabulary"), toAnkiId("learnkr-vocabulary"));
check("hashed ids sit in Anki's id range", toAnkiId("learnkr-vocabulary") >= 1e12 && toAnkiId("learnkr-vocabulary") < 4e12, true);
check("derived guids are stable", deriveGuid("w1"), deriveGuid("w1"));
check("derived guids differ by note", deriveGuid("w1") !== deriveGuid("w2"), true);
check("Anki's Default deck is LearnKR's", mapDeckId("1"), "default");

printSection("Import mapping");

const now = new Date(2026, 9, 14, 15);
const collection: AnkiCollection = {
    cards: [
        { data: "", did: 10, due: 5, factor: 0, flags: 0, id: 1, ivl: 0, lapses: 0, left: 0, nid: 100, odid: 0, odue: 0, ord: 0, queue: 0, reps: 0, type: 0 },
        { data: '{"s":12.5,"d":4.2,"lrt":1791000000}', did: 10, due: 640, factor: 2500, flags: 2, id: 2, ivl: 12, lapses: 1, left: 0, nid: 101, odid: 0, odue: 0, ord: 0, queue: 2, reps: 5, type: 2 },
        { data: "", did: 99, due: -100000, factor: 2500, flags: 0, id: 3, ivl: 30, lapses: 0, left: 0, nid: 102, odid: 11, odue: 650, ord: 0, queue: 2, reps: 3, type: 2 },
        { data: "", did: 10, due: 1791100000, factor: 0, flags: 0, id: 4, ivl: 0, lapses: 0, left: 1, nid: 103, odid: 0, odue: 0, ord: 1, queue: 1, reps: 1, type: 1 },
        { data: "", did: 10, due: 7, factor: 0, flags: 0, id: 5, ivl: 0, lapses: 0, left: 0, nid: 103, odid: 0, odue: 0, ord: 0, queue: -1, reps: 0, type: 0 },
    ],
    creationSeconds: 1736848800,
    deckConfigs: [{ desiredRetention: 0.95, fsrsParameters: [], id: "1", learnSteps: [1, 10], maximumInterval: 180, name: "Default", newPerDay: 30, relearnSteps: [10], reviewsPerDay: 300 }],
    decks: [
        { configId: "1", description: "", id: "1", isFiltered: false, name: "Default" },
        { configId: "1", description: "Korean words", id: "10", isFiltered: false, name: "Korean::Words" },
        { configId: "1", description: "", id: "11", isFiltered: false, name: "Korean::Other" },
        { configId: "1", description: "", id: "9", isFiltered: false, name: "Korean" },
        { configId: "1", description: "", id: "99", isFiltered: true, name: "Filtered" },
    ],
    notes: [
        { flds: "물<img src=\"water.jpg\">\x1fwater", guid: "g100", id: 100, mid: 50, mod: 1791000000, tags: " vocab " },
        { flds: "커피\x1fcoffee[sound:coffee.mp3]", guid: "g101", id: 101, mid: 50, mod: 1791000000, tags: "" },
        { flds: "학교\x1fschool", guid: "g102", id: 102, mid: 50, mod: 1791000000, tags: "" },
        { flds: "{{c1::저}}는 {{c2::학생}}\x1f", guid: "g103", id: 103, mid: 60, mod: 1791000000, tags: "" },
    ],
    notetypes: [
        { css: ".card{}", fields: [{ configId: "-111", description: "", name: "Front", ord: 0 }, { configId: "222", description: "", name: "Back", ord: 1 }], id: "50", kind: 0, name: "Basic", sortFieldIndex: 0, templates: [{ answerFormat: "{{FrontSide}}<hr id=answer>{{Back}}", configId: "333", name: "Card 1", ord: 0, questionFormat: "{{Front}}" }] },
        { css: ".cloze{}", fields: [{ configId: null, description: "", name: "Text", ord: 0 }, { configId: null, description: "", name: "Back Extra", ord: 1 }], id: "60", kind: 1, name: "Cloze", sortFieldIndex: 0, templates: [{ answerFormat: "{{cloze:Text}}", configId: null, name: "Cloze", ord: 0, questionFormat: "{{cloze:Text}}" }] },
    ],
    revlog: [
        { cid: 2, ease: 3, factor: 0, id: 1790000000000, ivl: -600, lastIvl: 0, time: 4000, type: 0 },
        { cid: 2, ease: 3, factor: 2500, id: 1790500000000, ivl: 12, lastIvl: -600, time: 3000, type: 1 },
    ],
    rolloverHour: 8,
    schemaVersion: 18,
};
const existing = { cards: [], deckConfigs: createDefaultDeckConfigs(), decks: createDefaultDecks(now), notes: [], notetypes: createBuiltInNotetypes(now) };
const plan = buildAnkiImportPlan(collection, existing, { withScheduling: true }, now);

check("notes added", plan.statistics.notesAdded, 4);
check("cards added", plan.statistics.cardsAdded, 5);
check("notetypes added", plan.statistics.notetypesAdded, 2);
check("filtered deck not created; parents kept", plan.decks.map((deck) => deck.name).sort().join("|"), "Korean|Korean::Other|Korean::Words");
check("preset imported with scheduling", plan.deckConfigs.map((config) => config.name).join(), "Default (Anki)");
check("media collected from fields", plan.mediaNames.join("|"), "coffee.mp3|water.jpg");
check("guid kept", plan.notes.find((note) => note.id === "anki-100")?.guid, "g100");
check("fields keyed by Anki field ids", plan.notes.find((note) => note.id === "anki-100")?.fields["anki--111"], "물<img src=\"water.jpg\">");

const cardFor = (id: string) => plan.cards.find((card) => card.id === id)!;
const reviewCard = cardFor("anki-101-anki-333");
check("review card state", reviewCard.state, "review");
check("review due day 640 → 2026-10-16", `${reviewCard.due!.getMonth() + 1}-${reviewCard.due!.getDate()}`, "10-16");
check("FSRS memory kept", `${reviewCard.stability}/${reviewCard.difficulty}`, "12.5/4.2");
check("flag kept", reviewCard.flag, 2);
check("lapses kept", reviewCard.lapses, 1);

const filteredCard = cardFor("anki-102-anki-333");
check("card in a filtered deck goes home", filteredCard.deckId, "anki-11");
check("…with its real due date", `${filteredCard.due!.getMonth() + 1}-${filteredCard.due!.getDate()}`, "10-26");
check("SM-2 card gets seeded memory", Math.round(filteredCard.stability ?? 0), 30);

check("cloze card ids are deletion numbers", plan.cards.filter((card) => card.noteId === "anki-103").map((card) => card.templateId).sort().join(), "c1,c2");
check("intraday learning due is an exact time", cardFor("anki-103-c2").due!.getTime(), 1791100000 * 1000);
check("suspended card", cardFor("anki-103-c1").isSuspended, true);
check("review history mapped", plan.reviewLogEntries.length, 2);
check("first review was a new card", plan.reviewLogEntries[0].stateBefore, "new");
check("learning step seconds", plan.reviewLogEntries[0].scheduledSeconds, 600);

const withoutScheduling = buildAnkiImportPlan(collection, existing, { withScheduling: false }, now);
check("without scheduling every card is new", withoutScheduling.cards.every((card) => card.state === "new"), true);
check("without scheduling no history", withoutScheduling.reviewLogEntries.length, 0);
check("without scheduling decks use LearnKR's default preset", withoutScheduling.decks.every((deck) => deck.deckConfigId === "default"), true);

const reimport = buildAnkiImportPlan(collection, { ...existing, notes: plan.notes, notetypes: [...existing.notetypes, ...plan.notetypes], decks: [...existing.decks, ...plan.decks], cards: plan.cards }, { withScheduling: true }, now);
check("re-import adds nothing", reimport.statistics.notesAdded + reimport.statistics.cardsAdded + reimport.statistics.decksAdded, 0);
check("re-import skips matched notes", reimport.statistics.notesSkipped, 4);

printSection("Export mapping");

const exported = buildAnkiExport({
    cards: plan.cards,
    deckConfigs: [...existing.deckConfigs, ...plan.deckConfigs],
    decks: [...existing.decks, ...plan.decks],
    notes: plan.notes,
    notetypes: [...existing.notetypes, ...plan.notetypes],
    reviewLog: plan.reviewLogEntries,
}, { deckId: null, withMedia: true, withScheduling: true }, now);

check("all notes exported", exported.notes.length, 4);
check("all cards exported", exported.cards.length, 5);
check("original note ids come back", exported.notes.map((note) => note.id).sort().join(), "100,101,102,103");
check("original guids come back", exported.notes.find((note) => note.id === 100)?.guid, "g100");
check("duplicate notetype names made unique", new Set(exported.notetypes.map((notetype) => notetype.name.toLowerCase())).size, exported.notetypes.length);
check("field config ids come back", exported.notetypes.find((notetype) => notetype.id === 50)?.fields[0].configId, "-111");
check("cloze ordinals", exported.cards.filter((card) => card.nid === 103).map((card) => card.ord).sort().join(), "0,1");
const exportedReview = exported.cards.find((card) => card.nid === 101)!;
check("review card due round-trips to its day", ankiDayToDate(exported.creationSeconds, exportedReview.due).getDate(), 16);
check("review history exported", exported.revlog.length, 2);
check("media exported", exported.mediaNames.join("|"), "coffee.mp3|water.jpg");

const engineNotetype = { ...existing.notetypes[1], id: "engine-x", kind: "engine" as const };
const engineExport = buildAnkiExport({
    cards: [{ ...plan.cards[0], notetypeId: "engine-x", noteId: "engine-note" }],
    deckConfigs: existing.deckConfigs,
    decks: [...existing.decks, ...plan.decks],
    notes: [{ ...plan.notes[0], id: "engine-note", notetypeId: "engine-x" }],
    notetypes: [engineNotetype],
    reviewLog: [],
}, { deckId: null, withMedia: false, withScheduling: false }, now);
check("engine cards are never exported", engineExport.cards.length, 0);
check("…and are counted as skipped", engineExport.skippedEngineNotes, 1);

console.log(`\nRan ${checkCount} checks.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} Anki format check(s) failed.`);
}

console.log("All Anki format checks passed.");
