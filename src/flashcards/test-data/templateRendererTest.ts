import { prepareCardSides } from "../../components/card-frame/cardFrameDocument";
import { createBuiltInNotetypes, createVocabularyNotetype } from "../defaults/BuiltInFlashcardDefaults";
import { createNewCard } from "../structure/FlashcardCard";
import type { FlashcardNote } from "../structure/FlashcardNote";
import type { FlashcardNotetype } from "../structure/FlashcardNotetype";
import {
    compareTypedAnswer,
    getClozeAnswerText,
    getTypeAnswerExpected,
    renderCard,
    renderCloze,
} from "../cycle/template/TemplateRenderer";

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

function note(notetypeId: string, fields: Record<string, string>, tags: string[] = []): FlashcardNote {
    return { createdAt: now, engineInstructions: null, fields, id: "n1", modifiedAt: now, notetypeId, tags };
}

function card(notetypeId: string, templateId: string) {
    return createNewCard({ deckId: "default", noteId: "n1", notetypeId, now, position: 1, templateId });
}

printSection("Basic and vocabulary cards");

const basic = renderCard({ card: card("basic", "card1"), deckName: "Default", note: note("basic", { back: "water", front: "물" }), notetype: byId("basic") });
check("basic question", basic.question, "물");
check("basic answer includes the front", basic.answer.startsWith("물"), true);
check("basic answer includes the back", basic.answer.endsWith("water"), true);
check("basic answer has the divider", basic.answer.includes("<hr id=answer>"), true);

const vocabulary = createVocabularyNotetype(now);
const word = renderCard({
    card: card(vocabulary.id, "recognition"),
    deckName: "Vocabulary",
    note: note(vocabulary.id, { english: "to eat", extraNotes: "", korean: "먹다", nuance: "casual" }),
    notetype: vocabulary,
});
check("vocabulary question shows Korean", word.question.includes("먹다"), true);
check("vocabulary answer shows nuance when present", word.answer.includes("<b>Nuance:</b> casual"), true);
check("vocabulary answer hides empty extra notes", word.answer.includes("notes\">\n"), false);
check("vocabulary css comes from the notetype", word.css.includes(".korean"), true);

printSection("Special fields and errors");

const special = renderCard({
    card: card("basic", "card1"),
    deckName: "Korean::Grammar",
    note: note("basic", { back: "", front: "x" }, ["verb", "core"]),
    notetype: { ...byId("basic"), templates: [{ ...byId("basic").templates[0], questionFormat: "{{Deck}}|{{Subdeck}}|{{Tags}}|{{Card}}|{{Type}}" }] },
});
check("special fields", special.question, "Korean::Grammar|Grammar|verb core|Card 1|Basic");

const unknown = renderCard({
    card: card("basic", "card1"),
    deckName: "Default",
    note: note("basic", { back: "", front: "x" }),
    notetype: { ...byId("basic"), templates: [{ ...byId("basic").templates[0], questionFormat: "{{Nope}}" }] },
});
check("an unknown field is reported, not thrown", unknown.question.includes("unknown field"), true);

printSection("Cloze");

check("active deletion hidden", renderCloze("{{c1::저}}는 학생", 1, true), '<span class="cloze" data-cloze="저" data-ordinal="1">[...]</span>는 학생');
check("hint shown instead of dots", renderCloze("{{c1::저::pronoun}}는", 1, true).includes("[pronoun]"), true);
check("active deletion revealed on the answer", renderCloze("{{c1::저}}는", 1, false), '<span class="cloze" data-ordinal="1">저</span>는');
check("other deletions shown as inactive", renderCloze("{{c1::a}} {{c2::b}}", 1, true).includes('cloze-inactive" data-ordinal="2">b</span>'), true);
check("nested: outer active hides everything inside", renderCloze("{{c1::outer {{c2::inner}}}}", 1, true).includes("[...]"), true);
check("nested: inner active keeps the outer text", renderCloze("{{c1::outer {{c2::inner}}}}", 2, true).startsWith("outer "), true);
check("no deletion for this card renders empty", renderCloze("{{c1::a}}", 3, true), "");
check("cloze answer text", getClozeAnswerText("{{c1::저}}는 {{c2::학생}}이에요", 2), "학생");

const clozeCard = renderCard({ card: card("cloze", "c2"), deckName: "Default", note: note("cloze", { backExtra: "extra", text: "{{c1::저}}는 {{c2::학생}}이에요" }), notetype: byId("cloze") });
check("cloze card c2 hides 학생", clozeCard.question.includes('data-cloze="학생"'), true);
check("cloze card c2 shows 저 as inactive", clozeCard.question.includes('cloze-inactive" data-ordinal="1">저'), true);

printSection("Type in the answer");

const typing: FlashcardNotetype = {
    ...byId("basic"),
    templates: [{ ...byId("basic").templates[0], answerFormat: "{{Front}}<hr id=answer>{{type:Back}}", questionFormat: "{{Front}} {{type:Back}}" }],
};
const typingNote = note("basic", { back: "먹다", front: "to eat" });
const typed = renderCard({ card: card("basic", "card1"), deckName: "Default", note: typingNote, notetype: typing });
check("question gets a type placeholder", typed.question.includes("[[type:Back]]"), true);
check("type field detected", typed.typeAnswerField?.fieldName, "Back");
check("expected answer", getTypeAnswerExpected(typing, typingNote, card("basic", "card1"), typed.typeAnswerField!), "먹다");
check("correct answer is all green", compareTypedAnswer("먹다", "먹다"), '<code id="typeans"><span class="typeGood">먹다</span></code>');
check("wrong character marked bad", compareTypedAnswer("먹다", "막다").includes('<span class="typeBad">막</span>'), true);
check("missing character marked missed", compareTypedAnswer("먹다", "먹").includes('<span class="typeMissed">다</span>'), true);
check("nothing typed shows the answer", compareTypedAnswer("먹다", ""), '<code id="typeans">먹다</code>');

const sides = prepareCardSides(typed.question, typed.answer, "<code>cmp</code>");
check("frame question gets the input box", sides.questionHtml.includes('id="typeans"'), true);
check("frame answer gets the comparison", sides.answerHtml.includes("<code>cmp</code>"), true);

printSection("Audio");

const audioNotetype: FlashcardNotetype = {
    ...byId("basic"),
    templates: [{ ...byId("basic").templates[0], answerFormat: "{{FrontSide}}<hr id=answer>{{Back}}[sound:b.mp3]", questionFormat: "{{Front}}[sound:a.mp3]" }],
};
const audioCard = renderCard({ card: card("basic", "card1"), deckName: "Default", note: note("basic", { back: "B", front: "F" }), notetype: audioNotetype });
check("question audio is re-tagged on the answer side", audioCard.answer.includes("[sound-q:a.mp3]"), true);

const audioSides = prepareCardSides(audioCard.question, audioCard.answer, null);
check("question audio key", audioSides.avItems.find((item) => item.kind === "sound" && item.file === "a.mp3" && item.key.startsWith("q")) !== undefined, true);
check("repeated question audio on the answer is keyed Q (not autoplayed)", audioSides.avItems.some((item) => item.key.startsWith("Q")), true);
check("answer audio keyed a", audioSides.avItems.some((item) => item.kind === "sound" && item.file === "b.mp3" && item.key.startsWith("a")), true);

console.log(`\nRan ${checkCount} checks.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} template renderer check(s) failed.`);
}

console.log("All template renderer checks passed.");
