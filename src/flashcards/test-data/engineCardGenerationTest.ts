import { createBuiltInNotetypes, createDefaultDeckConfigs, ENGINE_NOTETYPE_ID } from "../defaults/BuiltInFlashcardDefaults";
import { createNewCard } from "../structure/FlashcardCard";
import type { FlashcardDeck } from "../structure/FlashcardDeck";
import type { FlashcardNote } from "../structure/FlashcardNote";
import type { FlashcardNotetype } from "../structure/FlashcardNotetype";
import { createSeededRandom } from "../../lib/seededRandom";
import { answerCard } from "../cycle/scheduling/AnswerCard";
import { createSchedulingContext } from "../cycle/scheduling/NextCardStates";
import {
    buildEngineAvailabilityCheck,
    buildEngineReviewSnapshot,
    describeVariants,
    generateEngineCardContent,
    getPatternVariantGroups,
    getPinnedVariants,
    isGeneratedEngineField,
} from "../cycle/engine/EngineCardGeneration";
import { buildEngineRuntime } from "../cycle/engine/EngineRuntimeBuilder";
import { applyEngineConfigDefaults } from "../../services/engineConfigDefaults";
import { defaultEngineStructure } from "../../engine/defaults/DefaultEngineStructure";
import { getTemplateIdsToGenerate } from "../cycle/template/CardGeneration";
import { renderCard } from "../cycle/template/TemplateRenderer";
import { getNoteSortText } from "../cycle/editing/NoteEditing";
import { buildNoteSearchContext, searchNotes } from "../cycle/editing/NoteSearch";
import { buildStudyQueue } from "../cycle/queue/StudyQueue";
import { EngineGenerator } from "../../engine/cycle/engine-generator/EngineGenerator";
import { addTemplate } from "../cycle/editing/NotetypeEditing";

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

const now = new Date(2026, 0, 1);
const notetypes = createBuiltInNotetypes(now);
const engineType = notetypes.find((notetype) => notetype.id === ENGINE_NOTETYPE_ID)!;
const runtime = buildEngineRuntime(null);
const pattern = runtime.structure.getPatterns().find((candidate) => candidate.getIsEnabled())!;
const groups = runtime.structure.getVariantGroups();
/* The shipped defaults vary speech level (by word choice) but have no tense endings, so the tests
use whichever group some pattern really responds to, and a pattern that does not respond to it. */
const enabled = runtime.structure.getPatterns().filter((candidate) => candidate.getIsEnabled());
const probeGroup = Object.keys(groups).find((group) => enabled.some((candidate) => getPatternVariantGroups(runtime, candidate.getId()).has(group)))!;
const probeValues = groups[probeGroup] ?? [];
const variedPattern = enabled.find((candidate) => getPatternVariantGroups(runtime, candidate.getId()).has(probeGroup))!;
const fixedPattern = enabled.find((candidate) => !getPatternVariantGroups(runtime, candidate.getId()).has(probeGroup));

function engineNote(id: string, patternId: string, pinnedVariants: Record<string, string> = {}, notes = ""): FlashcardNote {
    return {
        createdAt: now,
        engineInstructions: { generationProfileId: null, patternId, pinnedVariants },
        fields: { english: "", korean: "", notes, pattern: "", variants: "" },
        id,
        modifiedAt: now,
        notetypeId: ENGINE_NOTETYPE_ID,
        tags: [],
    };
}

function engineCard(noteId: string, templateId = "card1", notetypeId = ENGINE_NOTETYPE_ID) {
    return createNewCard({ deckId: "default", noteId, notetypeId, now, position: 1, templateId });
}

printSection("Seeded randomness");

const first = createSeededRandom("card:1");
const again = createSeededRandom("card:1");
const sequence = Array.from({ length: 5 }, () => first());

check("same seed, same sequence", Array.from({ length: 5 }, () => again()).join(","), sequence.join(","));
check("values in [0, 1)", sequence.every((value) => value >= 0 && value < 1), true);
check("different seed, different sequence", createSeededRandom("card:2")() !== sequence[0], true);

printSection("Built-in notetype");

check("engine kind", engineType.kind, "engine");
check("one card per template", getTemplateIdsToGenerate(engineType, engineNote("n", pattern.getId())).join(","), "card1");
check("korean is generated", isGeneratedEngineField(engineType, "korean"), true);
check("notes are typed in", isGeneratedEngineField(engineType, "notes"), false);
check("vocabulary's korean field is not generated", isGeneratedEngineField(notetypes.find((notetype) => notetype.id === "learnkr-vocabulary")!, "korean"), false);
check("runtime has patterns", runtime.structure.getPatterns().length > 0, true);
check("runtime has alteration rules", runtime.alterationDefinitions.length > 0, true);

printSection("Generation");

const note = engineNote("n1", pattern.getId(), {}, "Remember <b>this</b>");
const card = engineCard("n1");
const content = generateEngineCardContent({ card, note, notetype: engineType, runtime, seed: "s1" });
const repeat = generateEngineCardContent({ card, note, notetype: engineType, runtime, seed: "s1" });

check("generated", content.status, "generated");

if (content.status === "generated" && repeat.status === "generated") {
    check("korean filled", content.fieldsByName.Korean.length > 0, true);
    check("english filled", content.fieldsByName.English.length > 0, true);
    check("pattern filled", content.fieldsByName.Pattern, pattern.getId());
    check("typed field kept", content.fieldsByName.Notes, "Remember <b>this</b>");
    check("same seed, same sentence", repeat.fieldsByName.Korean, content.fieldsByName.Korean);
    const used = getPatternVariantGroups(runtime, pattern.getId());

    check("variants list only what shaped the sentence", content.fieldsByName.Variants, describeVariants(Object.fromEntries(Object.entries(content.output.getActiveVariants()).filter(([group]) => used.has(group)))));

    const rendered = renderCard({ card, deckName: "Default", fieldsByName: content.fieldsByName, note, notetype: engineType });

    check("question shows the sentence", rendered.question.includes(content.fieldsByName.Korean), true);
    check("answer shows the translation", rendered.answer.includes(content.fieldsByName.English), true);
}

const sentences = new Set(Array.from({ length: 25 }, (_value, index) => {
    const result = generateEngineCardContent({ card, note, notetype: engineType, runtime, seed: `variety:${index}` });

    return result.status === "generated" ? `${result.fieldsByName.Korean}|${result.fieldsByName.Variants}` : "";
}));

check("different showings vary", sentences.size > 1, true);

printSection("Fixed variations");

check("some pattern varies by some group", variedPattern !== undefined, true);
check("speech level is detected through word choice", getPatternVariantGroups(runtime, variedPattern.getId()).has("speechLevel"), true);
check("probing is cached", getPatternVariantGroups(runtime, variedPattern.getId()), getPatternVariantGroups(runtime, variedPattern.getId()));

if (probeValues.length >= 2) {
    const fixedValue = probeValues[probeValues.length - 1];
    const pinnedNote = engineNote("n2", variedPattern.getId(), { [probeGroup]: fixedValue });
    const outcomes = Array.from({ length: 12 }, (_value, index) => generateEngineCardContent({ card: engineCard("n2"), note: pinnedNote, notetype: engineType, runtime, seed: `pin:${index}` }));

    check("note pin always applied", outcomes.every((outcome) => outcome.status === "generated" && outcome.output.getActiveVariants()[probeGroup] === fixedValue), true);
    check("label names the fixed value", outcomes.every((outcome) => outcome.status === "generated" && outcome.fieldsByName.Variants.split(" · ").includes(fixedValue)), true);

    const templatePinned: FlashcardNotetype = {
        ...engineType,
        templates: [{ ...engineType.templates[0], engineVariants: { [probeGroup]: probeValues[0] } }],
    };
    const overridden = generateEngineCardContent({ card: engineCard("n2"), note: pinnedNote, notetype: templatePinned, runtime, seed: "override" });

    check("card type pin wins over the note's", overridden.status === "generated" && overridden.output.getActiveVariants()[probeGroup], probeValues[0]);
    check("pins merged", JSON.stringify(getPinnedVariants(pinnedNote, templatePinned.templates[0])), JSON.stringify({ [probeGroup]: probeValues[0] }));

    const sameSeed = probeValues.map((value) => {
        const result = generateEngineCardContent({ card: engineCard("n2"), note: engineNote("n2", variedPattern.getId(), { [probeGroup]: value }), notetype: engineType, runtime, seed: "compare" });

        return result.status === "generated" ? result.fieldsByName.Korean : "";
    });

    check("pinned values give different sentences", new Set(sameSeed).size > 1 || probeValues.length < 2, true);
}

check("some pattern ignores that group", fixedPattern !== undefined, true);

if (fixedPattern) {
    const builtIn = generateEngineCardContent({ card: engineCard("n6"), note: engineNote("n6", fixedPattern.getId(), { [probeGroup]: probeValues[0] }), notetype: engineType, runtime, seed: "fixed" });

    check("a pin the pattern ignores still generates", builtIn.status, "generated");
    check("…and the label does not claim it", builtIn.status === "generated" && builtIn.fieldsByName.Variants.split(" · ").includes(probeValues[0]), false);
}

const withSecondType = addTemplate(engineType, "Past");

check("new engine card type copies the first's back", withSecondType.templates[1].answerFormat, engineType.templates[0].answerFormat);
check("…and front", withSecondType.templates[1].questionFormat, engineType.templates[0].questionFormat);
printSection("Review log snapshot");

if (content.status === "generated") {
    const snapshot = buildEngineReviewSnapshot(content);
    const answered = answerCard(card, 3, createSchedulingContext(createDefaultDeckConfigs()[0], now), { engineSnapshot: snapshot, timeTakenMs: 1000 });

    check("snapshot holds the sentence as plain text", snapshot?.korean, content.output.getKorean());
    check("snapshot holds the translation", snapshot?.english, content.output.getEnglish());
    check("snapshot holds the pattern", snapshot?.patternId, pattern.getId());
    check("snapshot holds every rolled variant", JSON.stringify(snapshot?.activeVariants), JSON.stringify(content.output.getActiveVariants()));
    check("snapshot reaches the review log entry", answered.reviewLogEntry.engineSnapshot, snapshot);
}

check("unavailable content has no snapshot", buildEngineReviewSnapshot({ message: "x", status: "unavailable" }), null);
check("a standard card has no snapshot", buildEngineReviewSnapshot(null), null);

check("other note types keep Anki's empty back", addTemplate(notetypes.find((notetype) => notetype.id === "basic")!, "Card 2").templates[1].answerFormat, "{{FrontSide}}\n\n<hr id=answer>\n\n");

printSection("Unavailable");

const missing = generateEngineCardContent({ card: engineCard("n3"), note: engineNote("n3", "no-such-pattern"), notetype: engineType, runtime, seed: "x" });

check("missing pattern", missing.status === "unavailable" && missing.message, "Pattern \"no-such-pattern\" no longer exists.");

const badValue = generateEngineCardContent({ card: engineCard("n4"), note: engineNote("n4", pattern.getId(), { tense: "someday" }), notetype: engineType, runtime, seed: "x" });

check("removed variant value", badValue.status, "unavailable");

const noInstructions: FlashcardNote = { ...engineNote("n5", pattern.getId()), engineInstructions: null };

check("no instructions", generateEngineCardContent({ card: engineCard("n5"), note: noInstructions, notetype: engineType, runtime, seed: "x" }).status, "unavailable");

printSection("Unseeded generation is unaffected");

const generator = new EngineGenerator("plain", "");
const seeded = generator.generateFromPatternId(runtime.structure, pattern.getId(), runtime.alterationDefinitions, {}, undefined, { random: () => 0 });
const plain = generator.generateFromPatternId(runtime.structure, pattern.getId(), runtime.alterationDefinitions);

check("seeded call works", seeded !== null, true);
check("plain call still works afterwards", plain !== null, true);

printSection("Queue availability");

const basicNote: FlashcardNote = { createdAt: now, engineInstructions: null, fields: { back: "b", front: "f" }, id: "b1", modifiedAt: now, notetypeId: "basic", tags: [] };
const notesById = new Map([note, engineNote("gone", "no-such-pattern"), basicNote].map((candidate) => [candidate.id, candidate]));
const notetypesById = new Map(notetypes.map((notetype) => [notetype.id, notetype]));
const checkWith = buildEngineAvailabilityCheck({ notesById, notetypesById, runtime });
const checkWithout = buildEngineAvailabilityCheck({ notesById, notetypesById, runtime: null });

check("ordinary card available", checkWith(engineCard("b1", "card1", "basic")), true);
check("good engine card available", checkWith(engineCard("n1")), true);
check("broken engine card held back", checkWith(engineCard("gone")), false);
check("engine cards wait for the engine", checkWithout(engineCard("n1")), false);
check("ordinary cards do not wait", checkWithout(engineCard("b1", "card1", "basic")), true);

const decks: FlashcardDeck[] = [{ createdAt: now, deckConfigId: "default", description: "", id: "default", modifiedAt: now, name: "Default" }];
const queue = buildStudyQueue({ cards: [engineCard("n1"), engineCard("gone"), engineCard("b1", "card1", "basic")], deckConfigs: createDefaultDeckConfigs(), decks, isCardAvailable: checkWith, now, rootDeckId: "default" });

check("two cards to study", queue.counts.new, 2);
check("one needs attention", queue.unavailableCount, 1);

printSection("Config defaults (shared with the Engine page)");

{
    const shipped = applyEngineConfigDefaults(null);
    const sparse = applyEngineConfigDefaults({
        ...shipped,
        configLists: { tags: ["kept"] },
        generationProfiles: [],
        patterns: [],
        variantGroups: {},
    });
    const sparseRuntime = buildEngineRuntime({ ...shipped, generationProfiles: [], patterns: [] });

    check("no saved config is the shipped defaults", shipped.patterns.length, defaultEngineStructure.getPatterns().length);
    check("an empty profile list falls back to the defaults", sparse.generationProfiles.length, defaultEngineStructure.getGenerationProfiles().length);
    check("empty variant groups fall back to the defaults", Object.keys(sparse.variantGroups).length, Object.keys(defaultEngineStructure.getVariantGroups()).length);
    check("an empty pattern list stays empty", sparse.patterns.length, 0);
    check("saved config lists are kept", sparse.configLists.tags?.[0], "kept");
    check("a missing numeric list is derived", (sparse.configLists.numericCategories ?? []).length > 0, true);
    check("the flashcard runtime applies the same defaults", sparseRuntime.structure.getGenerationProfiles().length, sparse.generationProfiles.length);
    check("and keeps the empty pattern list", sparseRuntime.structure.getPatterns().length, 0);
}

printSection("Browser");

check("sort text is the pattern", getNoteSortText(engineNote("s", "order-drink", { tense: "past" }), engineType), "order-drink (past)");
check("searchable by pattern", searchNotes([note], pattern.getId(), buildNoteSearchContext({ cards: [], decks, notetypes, now })).length, 1);

console.log(`\nRan ${checkCount} checks.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} engine card check(s) failed.`);
}

console.log("All engine card checks passed.");
