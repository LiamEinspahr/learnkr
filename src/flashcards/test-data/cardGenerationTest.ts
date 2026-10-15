import { buildMissingCards, getTemplateIdsToGenerate } from "../cycle/template/CardGeneration";
import { doesQuestionHaveContent, getClozeNumbers, isFieldEmpty, parseTemplate } from "../cycle/template/TemplateParser";
import { createBuiltInNotetypes, createVocabularyNotetype } from "../defaults/BuiltInFlashcardDefaults";
import type { FlashcardNote } from "../structure/FlashcardNote";
import type { FlashcardNotetype } from "../structure/FlashcardNotetype";
import { isNotetypeExportable } from "../structure/FlashcardNotetype";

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
const byId = (id: string): FlashcardNotetype => notetypes.find((notetype) => notetype.id === id)!;

function note(notetypeId: string, fields: Record<string, string>): FlashcardNote {
    return { createdAt: now, engineInstructions: null, fields, id: "n1", modifiedAt: now, notetypeId, tags: [] };
}

printSection("Template parsing");

check("plain replacement", parseTemplate("{{Front}}")[0].kind, "replacement");
check("filters are stored innermost-first", JSON.stringify((parseTemplate("{{text:cloze:Text}}")[0] as { filters: string[] }).filters), JSON.stringify(["cloze", "text"]));
check("unmatched close is kept as text", parseTemplate("{{/Nope}}")[0].kind, "text");
check("<br> alone is empty", isFieldEmpty("<br>"), true);
check("&nbsp; alone is empty", isFieldEmpty("&nbsp;"), true);
check("text is not empty", isFieldEmpty("물"), false);

check("content when the field is filled", doesQuestionHaveContent("{{Front}}", { Front: "물" }), true);
check("no content when the field is empty", doesQuestionHaveContent("{{Front}}", { Front: "" }), false);
check("special fields are not content", doesQuestionHaveContent("{{Tags}} {{FrontSide}}", {}), false);
check("conditional with empty gate", doesQuestionHaveContent("{{#Add}}{{Back}}{{/Add}}", { Add: "", Back: "x" }), false);
check("conditional with filled gate", doesQuestionHaveContent("{{#Add}}{{Back}}{{/Add}}", { Add: "y", Back: "x" }), true);
check("negated conditional", doesQuestionHaveContent("{{^Add}}{{Back}}{{/Add}}", { Add: "", Back: "x" }), true);
check("cloze numbers", getClozeNumbers("{{c3::a}} {{c1::b::hint}} {{c3::c}}").join(","), "1,3");

printSection("Card generation");

check("basic with front", getTemplateIdsToGenerate(byId("basic"), note("basic", { front: "a", back: "b" })).join(","), "card1");
check("basic with empty front", getTemplateIdsToGenerate(byId("basic"), note("basic", { front: "", back: "b" })).length, 0);
check("reversed makes two", getTemplateIdsToGenerate(byId("basic-reversed"), note("basic-reversed", { front: "a", back: "b" })).join(","), "card1,card2");
check("reversed with empty back makes one", getTemplateIdsToGenerate(byId("basic-reversed"), note("basic-reversed", { front: "a", back: "" })).join(","), "card1");
check("cloze makes one per number", getTemplateIdsToGenerate(byId("cloze"), note("cloze", { text: "{{c1::저}}는 {{c2::학생}}이에요" })).join(","), "c1,c2");
check("cloze without deletions makes none", getTemplateIdsToGenerate(byId("cloze"), note("cloze", { text: "no clozes" })).length, 0);

const vocabulary = createVocabularyNotetype(now);
check("vocabulary word makes a recognition card", getTemplateIdsToGenerate(vocabulary, note(vocabulary.id, { korean: "물", english: "water" })).join(","), "recognition");

const engineNotetype: FlashcardNotetype = {
    ...byId("basic"),
    id: "engine-test",
    kind: "engine",
    templates: [
        { answerFormat: "", engineVariants: { tense: "present" }, id: "present", name: "Present", questionFormat: "{{English}}" },
        { answerFormat: "", engineVariants: { tense: "past" }, id: "past", name: "Past", questionFormat: "{{English}}" },
    ],
};
check("engine notes make every template, with no fields filled", getTemplateIdsToGenerate(engineNotetype, note("engine-test", {})).join(","), "present,past");

printSection("Missing cards");

const reversed = byId("basic-reversed");
const reversedNote = note("basic-reversed", { front: "a", back: "" });
const first = buildMissingCards({ deckId: "default", existingCards: [], nextPosition: 7, note: reversedNote, notetype: reversed, now });
check("first pass creates one card", first.cards.length, 1);
check("position assigned", first.cards[0].position, 7);
check("position advances once per note", first.nextPosition, 8);

const filled = { ...reversedNote, fields: { front: "a", back: "b" } };
const second = buildMissingCards({ deckId: "default", existingCards: first.cards, nextPosition: 8, note: filled, notetype: reversed, now });
check("filling the back adds only the missing card", second.cards.map((card) => card.templateId).join(","), "card2");

const third = buildMissingCards({ deckId: "default", existingCards: [...first.cards, ...second.cards], nextPosition: 9, note: filled, notetype: reversed, now });
check("nothing is recreated", third.cards.length, 0);
check("position untouched when nothing is created", third.nextPosition, 9);

printSection("Export rule");

check("standard notetypes export", isNotetypeExportable(byId("basic")), true);
check("engine notetypes never export", isNotetypeExportable(engineNotetype), false);

console.log(`\nRan ${checkCount} checks.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} card generation check(s) failed.`);
}

console.log("All card generation checks passed.");
