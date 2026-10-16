import { createBuiltInNotetypes, createDefaultDeckConfigs, createDefaultDecks } from "../defaults/BuiltInFlashcardDefaults";
import { createNewCard } from "../structure/FlashcardCard";
import type { FlashcardCard } from "../structure/FlashcardCard";
import type { FlashcardDeck } from "../structure/FlashcardDeck";
import type { FlashcardNote } from "../structure/FlashcardNote";
import type { FlashcardNotetype } from "../structure/FlashcardNotetype";
import {
    clonePreset,
    formatSteps,
    isProtectedDeck,
    normalizeDeckName,
    parseSteps,
    planCreateDeck,
    planDeleteDeck,
    planDeletePreset,
    planRenameDeck,
    validateDeckConfig,
} from "../cycle/editing/DeckEditing";
import {
    findReusedSourceKeys,
    getDefaultCardMap,
    getDefaultFieldMap,
    getSourceCardKeys,
    getTargetCardKeys,
    planChangeNotetype,
} from "../cycle/editing/ChangeNotetype";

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
const later = new Date(2026, 0, 2);
const notetypes = createBuiltInNotetypes(now);
const byId = (id: string): FlashcardNotetype => notetypes.find((notetype) => notetype.id === id)!;

function deck(id: string, name: string, deckConfigId = "default"): FlashcardDeck {
    return { createdAt: now, deckConfigId, description: "", id, modifiedAt: now, name };
}

function note(id: string, notetypeId: string, fields: Record<string, string>): FlashcardNote {
    return { createdAt: now, engineInstructions: null, fields, id, modifiedAt: now, notetypeId, tags: [] };
}

function card(noteId: string, notetypeId: string, templateId: string, deckId = "default", extra: Partial<FlashcardCard> = {}): FlashcardCard {
    return { ...createNewCard({ deckId, noteId, notetypeId, now, position: 5, templateId }), ...extra };
}

printSection("Deck names");

check("normalize", normalizeDeckName("  Korean ::  Grammar:: "), "Korean::Grammar");
check("protected default", isProtectedDeck("default"), true);
check("protected vocabulary", isProtectedDeck("vocabulary"), true);
check("ordinary deck", isProtectedDeck("deck-x"), false);

const decks = [...createDefaultDecks(now), deck("k", "Korean", "preset-a"), deck("kg", "Korean::Grammar", "preset-a"), deck("kgv", "Korean::Grammar::Verbs"), deck("j", "Japanese")];

printSection("Create");

const created = planCreateDeck("Korean::Listening", decks, now);

check("subdeck created", created.error === null && created.decks.length, 1);
check("subdeck uses parent's preset", created.error === null && created.decks[0].deckConfigId, "preset-a");

const withParents = planCreateDeck("Language::Spanish::Food", decks, now);

check("missing parents created", withParents.error === null && withParents.decks.map((created) => created.name).join(","), "Language,Language::Spanish,Language::Spanish::Food");
check("focus is the requested deck", withParents.error === null && withParents.decks.find((created) => created.id === withParents.focusDeckId)?.name, "Language::Spanish::Food");
check("duplicate refused (any case)", planCreateDeck("korean ::grammar", decks, now).error, "There is already a deck called \"korean::grammar\".");
check("empty refused", planCreateDeck(" :: ", decks, now).error, "Give the deck a name.");

printSection("Rename / move");

const renamed = planRenameDeck("k", "Language::Korean", decks, later);

check("branch renamed", renamed.error === null && renamed.decks.filter((changed) => changed.id !== undefined && changed.name.startsWith("Language::Korean")).map((changed) => changed.name).sort().join(","), "Language::Korean,Language::Korean::Grammar,Language::Korean::Grammar::Verbs");
check("missing parent created on move", renamed.error === null && renamed.decks.some((changed) => changed.name === "Language" && !decks.some((existing) => existing.id === changed.id)), true);
check("ids kept", renamed.error === null && renamed.decks.some((changed) => changed.id === "kgv"), true);
check("into itself refused", planRenameDeck("k", "Korean::Grammar::Korean", decks, later).error, "A deck cannot be moved inside itself.");
check("clash refused", planRenameDeck("j", "Korean", decks, later).error, "There is already a deck called \"Korean\".");
check("case-only rename allowed", planRenameDeck("j", "japanese", decks, later).error, null);
check("leaf rename touches only the leaf", (() => { const plan = planRenameDeck("kgv", "Korean::Grammar::Verb Endings", decks, later); return plan.error === null ? plan.decks.length : -1; })(), 1);

printSection("Delete");

const cards = [
    card("n1", "basic", "card1", "kg"),
    card("n2", "basic-reversed", "card1", "kgv"),
    card("n2", "basic-reversed", "card2", "j"),
    card("n3", "basic", "card1", "j"),
];
const notes = [note("n1", "basic", {}), note("n2", "basic-reversed", {}), note("n3", "basic", {})];
const deletion = planDeleteDeck({ cards, deckId: "kg", decks, notes, now: later })!;

check("deck and subdeck deleted", deletion.deletedDeckIds.sort().join(","), "kg,kgv");
check("their cards deleted", deletion.deletedCardIds.sort().join(","), "n1-card1,n2-card1");
check("note with a card elsewhere kept", deletion.deletedNoteIds.join(","), "n1");
check("Default cannot be deleted", planDeleteDeck({ cards, deckId: "default", decks, notes, now }), null);

const nested = decks.map((candidate) => (candidate.id === "vocabulary" ? { ...candidate, name: "Korean::Vocabulary" } : candidate));
const nestedDelete = planDeleteDeck({ cards: [], deckId: "k", decks: nested, notes: [], now: later })!;

check("protected subdeck survives", nestedDelete.deletedDeckIds.includes("vocabulary"), false);
check("…moved to the top level", nestedDelete.movedDecks.map((moved) => moved.name).join(","), "Vocabulary");

printSection("Presets");

check("steps parse", parseSteps("1m 10m 1h 1d")?.join(","), "1,10,60,1440");
check("seconds", parseSteps("30s")?.[0], 0.5);
check("bare number is minutes", parseSteps("15")?.[0], 15);
check("empty is no steps", parseSteps("")?.length, 0);
check("garbage refused", parseSteps("1x"), null);
check("zero refused", parseSteps("0m"), null);
check("format", formatSteps([1, 10, 60, 1440, 0.5, 90]), "1m 10m 1h 1d 30s 90m");

const configs = createDefaultDeckConfigs();

check("default preset valid", validateDeckConfig(configs[0], configs).length, 0);
check("bad retention", validateDeckConfig({ ...configs[0], desiredRetention: 0.5 }, configs).length, 1);
check("NaN limit", validateDeckConfig({ ...configs[0], newCardsPerDay: Number.NaN }, configs).length, 1);
check("duplicate name", validateDeckConfig({ ...configs[0], id: "other", name: "vocabulary" }, configs)[0], "There is already a preset called \"vocabulary\".");

const clone = clonePreset(configs[0], "Default copy", configs);

check("clone gets a new id", clone.id !== configs[0].id && clone.id.startsWith("preset-"), true);
check("clone steps are a copy", clone.learningStepsMinutes !== configs[0].learningStepsMinutes, true);
check("built-in preset cannot be deleted", planDeletePreset("default", decks, later), null);
check("decks move to Default", planDeletePreset("preset-a", decks, later)?.map((moved) => `${moved.id}:${moved.deckConfigId}`).join(","), "k:default,kg:default");

printSection("Change note type: defaults");

const basic = byId("basic");
const reversed = byId("basic-reversed");
const cloze = byId("cloze");
const mc = byId("multiple-choice");
const typeAnswer = byId("type-answer");

const describeMap = (map: Record<string, string | null>) => Object.entries(map).map(([to, from]) => `${to}<${from}`).sort().join(",");

check("fields by name", describeMap(getDefaultFieldMap(basic, reversed)), "back<back,front<front");
check("fields by position", describeMap(getDefaultFieldMap(basic, typeAnswer)), "answer<back,explanation<null,question<front");
check("source keys (standard)", getSourceCardKeys(reversed, []).join(","), "card1,card2");
check("source keys (cloze)", getSourceCardKeys(cloze, [card("x", "cloze", "c3"), card("x", "cloze", "c1")]).join(","), "c1,c3");
check("target keys (cloze) cover the source", getTargetCardKeys(cloze, ["card1", "card2"]).join(","), "c1,c2");
check("target keys (cloze) up to the highest number", getTargetCardKeys(cloze, ["c1", "c3"]).join(","), "c1,c2,c3");
check("cards by position", JSON.stringify(getDefaultCardMap(["card1", "card2"], ["card1"])), JSON.stringify({ card1: "card1" }));
check("reuse detected", findReusedSourceKeys({ a: "card1", b: "card1" }).join(","), "card1");

printSection("Change note type: plan");

const reviewed = card("r1", "basic-reversed", "card2", "j", { reps: 7, stability: 12.5, state: "review" });
const reversedNote = note("r1", "basic-reversed", { back: "water", front: "물" });
const reversedCards = [card("r1", "basic-reversed", "card1", "j", { reps: 3 }), reviewed];

/* Swap the two cards: the reviewed card2 continues as card1, and card1 as card2. */
const swap = planChangeNotetype({
    cardMap: { card1: "card2", card2: "card1" },
    cards: reversedCards,
    fieldMap: { back: "front", front: "back" },
    from: reversed,
    notes: [reversedNote],
    now: later,
    to: reversed,
});

check("fields swapped", swap.notes[0].fields.front, "water");
check("schedule follows the card", swap.cards.find((changed) => changed.id === "r1-card1")?.stability, 12.5);
check("re-keyed ids", [...swap.cardIdChanges.entries()].map(([from, to]) => `${from}>${to}`).sort().join(","), "r1-card1>r1-card2,r1-card2>r1-card1");
check("swap deletes nothing", swap.deletedCardIds.length, 0);

const toBasic = planChangeNotetype({
    cardMap: { card1: "card2" },
    cards: reversedCards,
    fieldMap: getDefaultFieldMap(reversed, basic),
    from: reversed,
    notes: [reversedNote],
    now: later,
    to: basic,
});

check("one card kept", toBasic.keptCardCount, 1);
check("the reviewed one", toBasic.cards[0].reps, 7);
check("it keeps its deck", toBasic.cards[0].deckId, "j");
check("its notetype updated", toBasic.cards[0].notetypeId, "basic");
check("card2's old id is deleted; card1's is reused by the moved card", toBasic.deletedCardIds.join(","), "r1-card2");
check("…which is the reviewed card under its new id", toBasic.cards[0].id, "r1-card1");
check("note moved", toBasic.notes[0].notetypeId, "basic");
check("note modified", toBasic.notes[0].modifiedAt, later);

const toCloze = planChangeNotetype({
    cardMap: { c1: "card1", c2: null },
    cards: reversedCards,
    fieldMap: { backExtra: "back", text: "front" },
    from: reversed,
    notes: [reversedNote],
    now: later,
    to: cloze,
});

check("cloze: card continues as c1", toCloze.cards.map((changed) => changed.id).join(","), "r1-c1");
check("cloze: no deletion flagged", toCloze.notesNeedingFixes[0]?.problems[0], "no cloze deletion");

const unmapped = planChangeNotetype({
    cardMap: { card1: null },
    cards: reversedCards,
    fieldMap: { back: null, front: null },
    from: reversed,
    notes: [reversedNote],
    now: later,
    to: basic,
});

check("note with no cards refused", unmapped.notesWithoutCards.join(","), "r1");

const generated = planChangeNotetype({
    cardMap: { card1: "card1", card2: null },
    cards: [card("b1", "basic", "card1", "j")],
    fieldMap: { back: "back", front: "front" },
    from: basic,
    notes: [note("b1", "basic", { back: "B", front: "F" })],
    now: later,
    to: reversed,
});

check("new card type generated", generated.newCardCount, 1);
check("generated in the note's deck", generated.cards.find((changed) => changed.templateId === "card2")?.deckId, "j");
check("at the note's position", generated.cards.find((changed) => changed.templateId === "card2")?.position, 5);

const toQuiz = planChangeNotetype({
    cardMap: { card1: "card1" },
    cards: [card("b1", "basic", "card1")],
    fieldMap: getDefaultFieldMap(basic, mc),
    from: basic,
    notes: [note("b1", "basic", { back: "water", front: "물" })],
    now: later,
    to: mc,
});

check("quiz target flags the list format", toQuiz.notesNeedingFixes[0]?.problems[0], "Choices needs at least two choices.");
check("notes of another type are ignored", planChangeNotetype({ cardMap: {}, cards: [], fieldMap: {}, from: basic, notes: [reversedNote], now: later, to: mc }).notes.length, 0);

console.log(`\nRan ${checkCount} checks.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} organizing check(s) failed.`);
}

console.log("All organizing checks passed.");
