import { createBuiltInNotetypes } from "../defaults/BuiltInFlashcardDefaults";
import type { FlashcardCard } from "../structure/FlashcardCard";
import { createNewCard } from "../structure/FlashcardCard";
import type { FlashcardDeck } from "../structure/FlashcardDeck";
import type { FlashcardNote } from "../structure/FlashcardNote";
import { checkMedia } from "../cycle/editing/MediaCheck";
import {
    buildEditedNote,
    findDuplicateNotes,
    getNextCardPosition,
    getNextClozeNumber,
    getNoteSortText,
    moveCardsToDeck,
    parseTags,
    planNoteSave,
} from "../cycle/editing/NoteEditing";
import { buildMediaSearch, buildNoteSearchContext, searchNotes } from "../cycle/editing/NoteSearch";
import {
    addField,
    addTemplate,
    cloneNotetype,
    findUnknownFieldReferences,
    isProtectedField,
    isProtectedTemplate,
    planNotetypeSave,
    removeField,
    removeTemplate,
    renameField,
    renameFieldInTemplate,
    updateTemplate,
    validateFieldName,
    validateNotetype,
} from "../cycle/editing/NotetypeEditing";

let failureCount = 0;
let checkCount = 0;

function check(label: string, actual: unknown, expected: unknown): void {
    checkCount += 1;

    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        failureCount += 1;
        console.log(`  FAIL  ${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    }
}

function printSection(title: string): void {
    console.log(`\n////////////${title}/////////////`);
}

const now = new Date("2026-10-15T12:00:00Z");
const notetypes = createBuiltInNotetypes(now);
const basic = notetypes.find((notetype) => notetype.id === "basic")!;
const reversed = notetypes.find((notetype) => notetype.id === "basic-reversed")!;
const cloze = notetypes.find((notetype) => notetype.id === "cloze")!;
const vocabulary = notetypes.find((notetype) => notetype.id === "learnkr-vocabulary")!;

function note(id: string, notetypeId: string, fields: Record<string, string>, tags: string[] = [], createdAt = now): FlashcardNote {
    return { createdAt, engineInstructions: null, fields, id, modifiedAt: now, notetypeId, tags };
}

function card(noteId: string, notetypeId: string, templateId: string, deckId: string, position: number): FlashcardCard {
    return createNewCard({ deckId, noteId, notetypeId, now, position, templateId });
}

printSection("Field names and template text");

check("rename plain", renameFieldInTemplate("{{Front}} / {{ Front }}", "Front", "Korean"), "{{Korean}} / {{Korean}}");
check("rename sections", renameFieldInTemplate("{{#Front}}x{{/Front}}{{^Front}}y{{/Front}}", "Front", "Korean"), "{{#Korean}}x{{/Korean}}{{^Korean}}y{{/Korean}}");
check("rename filtered", renameFieldInTemplate("{{type:Front}} {{text:cloze:Front}}", "Front", "K"), "{{type:K}} {{text:cloze:K}}");
check("other fields and comments untouched", renameFieldInTemplate("{{Frontier}} {{!Front}} {{FrontSide}}", "Front", "K"), "{{Frontier}} {{!Front}} {{FrontSide}}");
check("field name validation: colon", validateFieldName("a:b", []) !== null, true);
check("field name validation: reserved", validateFieldName("FrontSide", []) !== null, true);
check("field name validation: duplicate ignores case", validateFieldName("front", ["Front"]) !== null, true);
check("field name validation: ok", validateFieldName("Hanja", ["Front"]), null);
check("unknown references", findUnknownFieldReferences("{{Front}} {{Missing}} {{#Gone}}{{/Gone}} {{Tags}}", ["Front"]), ["Missing", "Gone"]);

printSection("Draft operations");

const renamed = renameField(basic, "front", "Korean");
check("rename updates the field", renamed.fields[0].name, "Korean");
check("rename updates templates", renamed.templates[0].questionFormat, "{{Korean}}");
check("rename keeps the id", renamed.fields[0].id, "front");

const withField = addField(basic, "Hanja");
check("added field", withField.fields.map((field) => field.name), ["Front", "Back", "Hanja"]);
check("removing sort field moves sort to the first field", removeField(basic, "front").sortFieldId, "back");
check("shipped field protected", isProtectedField(vocabulary, "korean"), true);
check("added field not protected", isProtectedField(withField, withField.fields[2].id), false);
check("shipped template protected", isProtectedTemplate(reversed, "card2"), true);
check("validation: two templates with one name", validateNotetype(updateTemplate(reversed, "card2", { name: "Card 1" })).length, 1);
check("validation: clean", validateNotetype(basic), []);

const clone = cloneNotetype(reversed, "My Type", notetypes.map((notetype) => notetype.id), now);
check("clone is not built in", clone.isBuiltIn, false);
check("clone has a new id", clone.id !== reversed.id && clone.id.startsWith("nt-"), true);
check("clone keeps templates", clone.templates.length, 2);
check("clone deep-copies", clone.fields !== reversed.fields, true);

printSection("Saving a notetype");

const noteA = note("a", "basic", { back: "water", front: "물" });
const noteB = note("b", "basic", { back: "", front: "불" });
const basicCards = [card("a", "basic", "card1", "korean", 4), card("b", "basic", "card1", "korean", 5)];
const withReverse = addTemplate(basic, "Card 2");
const reverseId = withReverse.templates[1].id;
const reverseDraft = updateTemplate(withReverse, reverseId, { questionFormat: "{{Back}}" });
const savePlan = planNotetypeSave({
    cards: basicCards, defaultDeckId: "default", draft: reverseDraft, nextPosition: 10, notes: [noteA, noteB], now, original: basic,
});
check("new card type gives cards only where the front has content", savePlan.newCards.map((c) => c.id), [`a-${reverseId}`]);
check("new card joins the note's deck", savePlan.newCards[0].deckId, "korean");
check("new card shares the note's position", savePlan.newCards[0].position, 4);
check("nothing deleted", savePlan.deletedCardIds, []);

const reversedCards = [card("a", "basic-reversed", "card1", "korean", 1), card("a", "basic-reversed", "card2", "korean", 1)];
const removePlan = planNotetypeSave({
    cards: reversedCards, defaultDeckId: "default", draft: removeTemplate(reversed, "card2"), nextPosition: 10,
    notes: [note("a", "basic-reversed", { back: "water", front: "물" })], now, original: reversed,
});
check("removing a card type deletes its cards", removePlan.deletedCardIds, ["a-card2"]);
check("and creates none", removePlan.newCards.length, 0);

const clozePlan = planNotetypeSave({
    cards: [card("c", "cloze", "c1", "default", 0)], defaultDeckId: "default", draft: { ...cloze, css: "x" }, nextPosition: 1,
    notes: [note("c", "cloze", { text: "{{c1::a}} {{c2::b}}" })], now, original: cloze,
});
check("cloze cards are never deleted by a template change", clozePlan.deletedCardIds, []);
check("cloze save fills a missing deletion", clozePlan.newCards.map((c) => c.id), ["c-c2"]);

printSection("Notes");

check("tags", parseTags("  verb Verb  noun　food "), ["verb", "noun", "food"]);
check("next position", getNextCardPosition(basicCards), 6);
check("next position of nothing", getNextCardPosition([]), 0);
check("next cloze number", getNextClozeNumber({ a: "{{c1::x}} {{c3::y}}", b: "{{c2::z}}" }), 4);
check("first cloze number", getNextClozeNumber({ a: "plain" }), 1);

const edited = buildEditedNote({ existing: { ...noteA, fields: { ...noteA.fields, removed: "stale" } }, notetype: basic, now, tags: ["x"], values: { back: "water!", front: "물" } });
check("edited note drops stale fields", Object.keys(edited.fields).sort(), ["back", "front"]);
check("edited note keeps id", edited.id, "a");
const created = buildEditedNote({ existing: null, notetype: cloze, now, tags: [], values: { text: "{{c1::a}}" } });
check("new note id", created.id.startsWith("n"), true);
check("new cloze note gets its card", planNoteSave({ cards: basicCards, deckId: "default", note: created, notetype: cloze, now }).newCards.map((c) => c.templateId), ["c1"]);
check("new card position continues", planNoteSave({ cards: basicCards, deckId: "default", note: created, notetype: cloze, now }).newCards[0].position, 6);
const emptyNote = buildEditedNote({ existing: null, notetype: basic, now, tags: [], values: { back: "x", front: "" } });
check("note with empty front would have no cards", planNoteSave({ cards: [], deckId: "default", note: emptyNote, notetype: basic, now }).wouldHaveNoCards, true);
check("duplicate ignores markup and case", findDuplicateNotes([noteA, noteB], basic, { front: "<b>물</b> " }, null).map((n) => n.id), ["a"]);
check("own note is not a duplicate", findDuplicateNotes([noteA], basic, { front: "물" }, "a").length, 0);
check("move cards skips those already there", moveCardsToDeck(basicCards, "korean", now).length, 0);
check("sort text strips markup and sound", getNoteSortText(note("s", "basic", { front: "<b>물</b> [sound:mul.mp3]" }), basic), "물");

printSection("Search");

const decks: FlashcardDeck[] = [
    { createdAt: now, deckConfigId: "default", description: "", id: "korean", modifiedAt: now, name: "Korean" },
    { createdAt: now, deckConfigId: "default", description: "", id: "grammar", modifiedAt: now, name: "Korean::Grammar" },
    { createdAt: now, deckConfigId: "default", description: "", id: "other", modifiedAt: now, name: "Other" },
];
const searchNotesList = [
    note("1", "basic", { back: "water", front: "<b>물</b>" }, ["noun"], new Date("2026-10-14T00:00:00Z")),
    note("2", "basic", { back: "fire", front: "불 <img src=\"fire.jpg\">" }, ["noun::element"], new Date("2026-01-01T00:00:00Z")),
    note("3", "cloze", { text: "{{c1::가다}} means to go" }, []),
];
const searchCards = [
    card("1", "basic", "card1", "korean", 0),
    { ...card("2", "basic", "card1", "grammar", 1), due: new Date("2026-10-15T00:00:00Z"), state: "review" as const },
    { ...card("3", "cloze", "c1", "other", 2), isSuspended: true },
];
const context = buildNoteSearchContext({ cards: searchCards, decks, notetypes, now });
const ids = (query: string) => searchNotes(searchNotesList, query, context).map((n) => n.id);

check("empty query finds all", ids(""), ["1", "2", "3"]);
check("text ignores markup", ids("물"), ["1"]);
check("text is case-insensitive", ids("WATER"), ["1"]);
check("wildcard", ids("w*r"), ["1"]);
check("negation", ids("-물"), ["2", "3"]);
check("deck includes subdecks", ids("deck:korean"), ["1", "2"]);
check("deck child only", ids("deck:korean::grammar"), ["2"]);
check("note type", ids("note:cloze"), ["3"]);
check("quoted note type", ids("note:\"Basic\""), ["1", "2"]);
check("tag includes children", ids("tag:noun"), ["1", "2"]);
check("tag:none", ids("tag:none"), ["3"]);
check("is:due", ids("is:due"), ["2"]);
check("is:new", ids("is:new"), ["1", "3"]);
check("is:suspended", ids("is:suspended"), ["3"]);
check("added", ids("added:2"), ["1", "3"]);
check("field search is whole-field", ids("back:wat"), []);
check("field search with wildcard", ids("back:wat*"), ["1"]);
check("or", ids("water or fire"), ["1", "2"]);
check("and", ids("tag:noun deck:korean::grammar"), ["2"]);
check("phrase", ids("\"means to go\""), ["3"]);
check("media search", ids(buildMediaSearch("fire.jpg")), ["2"]);

printSection("Check Media");

const media = checkMedia({
    notes: [
        note("m1", "basic", { back: "[sound:mul.mp3]", front: "<img src=\"water.jpg\">" }),
        note("m2", "basic", { back: "", front: "<img src='water.jpg'> <img src=\"gone.png\">" }),
    ],
    notetypes: [{ ...basic, templates: [{ ...basic.templates[0], questionFormat: "{{Front}}<img src=\"logo.png\">" }] }],
    storedNames: ["water.jpg", "mul.mp3", "logo.png", "old.jpg", "_font.ttf"],
});
check("missing with note count", media.missing, [{ name: "gone.png", noteCount: 1 }]);
check("unused skips underscore files and template media", media.unused, ["old.jpg"]);
check("counts", [media.referencedCount, media.storedCount], [4, 5]);
check("NFC comparison", checkMedia({ notes: [note("n", "basic", { front: "<img src=\"가.png\">" })], notetypes: [], storedNames: ["가.png"] }).missing.length, 0);

console.log(`\nRan ${checkCount} checks.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} editing check(s) failed.`);
}

console.log("All editing checks passed.");
