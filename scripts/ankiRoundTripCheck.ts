/* Developer check: runs LearnKR's real Anki import and export code on a package, with no Firebase.

    vite build --config scripts/engine-test.vite.config.mjs --ssr scripts/ankiRoundTripCheck.ts \
      --outDir .engine-test --emptyOutDir && node .engine-test/ankiRoundTripCheck.js <in.colpkg|apkg> <out.apkg>

It imports the package into an empty in-memory LearnKR collection, prints what LearnKR would show,
then exports everything (with scheduling and media) to <out.apkg>. Importing that file with Anki's
own backend and comparing it with the original is the real test (see ARCHITECTURE.md §10). Lives
outside src/ because it uses Node APIs. */
import fs from "node:fs";
import { readAnkiPackage } from "../src/flashcards/anki/AnkiPackageReader";
import { buildAnkiImportPlan } from "../src/flashcards/anki/AnkiImportMapping";
import { buildAnkiExport } from "../src/flashcards/anki/AnkiExportMapping";
import { writeAnkiPackage } from "../src/flashcards/anki/AnkiPackageWriter";
import { buildStudyQueue } from "../src/flashcards/cycle/queue/StudyQueue";
import { createBuiltInNotetypes, createDefaultDeckConfigs, createDefaultDecks } from "../src/flashcards/defaults/BuiltInFlashcardDefaults";

const [inputPath, outputPath] = process.argv.slice(2);

if (!inputPath || !outputPath) {
    throw new Error("usage: node ankiRoundTripCheck.js <in.colpkg|apkg> <out.apkg>");
}

const started = Date.now();
const ankiPackage = await readAnkiPackage(new Uint8Array(fs.readFileSync(inputPath)));
const source = ankiPackage.collection;

console.log(`read: schema ${source.schemaVersion}, ${source.notes.length} notes, ${source.cards.length} cards, ${source.revlog.length} revlog, ${ankiPackage.mediaNames.length} media, ${source.notetypes.length} notetypes, ${source.decks.length} decks (${Date.now() - started} ms)`);

const now = new Date();
const existing = { cards: [], deckConfigs: createDefaultDeckConfigs(), decks: createDefaultDecks(now), notes: [], notetypes: createBuiltInNotetypes(now) };
const plan = buildAnkiImportPlan(source, existing, { withScheduling: true }, now);

console.log("import plan:", JSON.stringify(plan.statistics));
console.log(`media referenced: ${plan.mediaNames.length}, present in package: ${plan.mediaNames.filter((name) => ankiPackage.mediaNames.includes(name)).length}`);

const learnkr = {
    cards: plan.cards,
    deckConfigs: [...existing.deckConfigs, ...plan.deckConfigs],
    decks: [...existing.decks, ...plan.decks],
    notes: plan.notes,
    notetypes: [...existing.notetypes, ...plan.notetypes],
};

for (const deck of learnkr.decks.filter((candidate) => !candidate.name.includes("::"))) {
    const queue = buildStudyQueue({ cards: learnkr.cards, deckConfigs: learnkr.deckConfigs, decks: learnkr.decks, now, rootDeckId: deck.id });

    console.log(`learnkr deck "${deck.name}": new ${queue.counts.new}, learning ${queue.counts.learning}, due ${queue.counts.review}`);
}

const exported = buildAnkiExport({ ...learnkr, reviewLog: plan.reviewLogEntries }, { deckId: null, withMedia: true, withScheduling: true }, now);
const written = await writeAnkiPackage(exported, (name) => ankiPackage.readMedia(name));

fs.writeFileSync(outputPath, written.bytes);
console.log(`export: ${exported.notes.length} notes, ${exported.cards.length} cards, ${exported.revlog.length} revlog, ${written.mediaFiles} media, ${written.missingMedia.length} missing → ${outputPath} (${written.bytes.length} bytes, ${Date.now() - started} ms total)`);
