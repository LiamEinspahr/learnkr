import { prepareCardSides } from "../../components/card-frame/cardFrameDocument";
import { createBuiltInNotetypes } from "../defaults/BuiltInFlashcardDefaults";
import { createNewCard } from "../structure/FlashcardCard";
import type { FlashcardNote } from "../structure/FlashcardNote";
import type { FlashcardNotetype } from "../structure/FlashcardNotetype";
import { getTemplateIdsToGenerate } from "../cycle/template/CardGeneration";
import { isTypedAnswerCorrect, renderCard } from "../cycle/template/TemplateRenderer";
import { renameFieldInTemplate } from "../cycle/editing/NotetypeEditing";
import {
    normalizeTypedAnswer,
    parseBlankNotes,
    parseBlanks,
    parseChoiceList,
    serializeBlankNotes,
    serializeChoiceList,
} from "../cycle/quiz/QuizFormat";
import {
    fillQuizPlaceholders,
    getQuizOrder,
    gradeCard,
    gradeQuiz,
    parseFrameResponses,
} from "../cycle/quiz/QuizRendering";
import type { QuizSpec } from "../cycle/quiz/QuizRendering";
import { buildExampleQuizValue, getQuizFieldRoles, usesQuizFilters, validateQuizValues } from "../cycle/quiz/QuizFields";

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

function card(notetypeId: string) {
    return createNewCard({ deckId: "default", noteId: "n1", notetypeId, now, position: 1, templateId: "card1" });
}

const choices = [
    "[x] 가요 || Present tense, <b>polite</b>.",
    "[ ] 갔어요 || Past tense.",
    "[ ] 갈 거예요",
    "[ ] <img src=\"go.png\"> [sound:go.mp3] || Picture choice",
].join("\n");

printSection("Choice list format");

const parsed = parseChoiceList(choices);

check("four items", parsed.length, 4);
check("first is marked", parsed[0].isMarked, true);
check("second is not", parsed[1].isMarked, false);
check("text keeps HTML", parsed[0].text, "가요");
check("explanation keeps HTML", parsed[0].explanation, "Present tense, <b>polite</b>.");
check("explanation optional", parsed[2].explanation, "");
check("media in text", parsed[3].text, "<img src=\"go.png\"> [sound:go.mp3]");
check("round trip", serializeChoiceList(parsed), choices);
check("a pipe in a cell is escaped", serializeChoiceList([{ explanation: "a || b", isMarked: true, text: "x|y" }]), "[x] x&#124;y || a &#124;&#124; b");
check("…and still parses as one cell", parseChoiceList("[x] x&#124;y || a &#124;&#124; b")[0].explanation, "a &#124;&#124; b");
check("a newline in a cell becomes a space", serializeChoiceList([{ explanation: "line one\nline two", isMarked: false, text: "t" }]), "[ ] t || line one line two");
check("empty rows are dropped", serializeChoiceList([{ explanation: "", isMarked: true, text: "" }, { explanation: "", isMarked: false, text: "b" }]), "[ ] b");
check("explanation-only rows are kept", serializeChoiceList([{ explanation: "why", isMarked: false, text: "" }]), "[ ]  || why");
check("lenient: * marks", parseChoiceList("* yes\n- no\nplain").map((item) => item.isMarked).join(","), "true,false,false");
check("lenient: [X] marks", parseChoiceList("[X] yes")[0].text, "yes");
check("blank lines skipped", parseChoiceList("[x] a\n\n  \n[ ] b").length, 2);
check("empty value, no items", parseChoiceList("").length, 0);

printSection("Blanks format");

const blankText = "저{{c1::는}} {{c2::학생::noun}}이에요. 친구{{c1::는}} 의사예요.";
const blanks = parseBlanks(blankText);

check("three blanks", blanks.length, 3);
check("hint read", blanks[1].hint, "noun");
check("answer without hint", blanks[1].answer, "학생");
check("repeated number kept per occurrence", blanks[2].clozeNumber, 1);
check("indexes in order", blanks.map((blank) => blank.index).join(","), "0,1,2");

const notes = parseBlankNotes("c1 || Topic marker after a vowel.\nc2 || A noun.\nnot a note\nc3 ||   ");

check("two notes", notes.size, 2);
check("note text", notes.get(1), "Topic marker after a vowel.");
check("notes round trip", serializeBlankNotes(notes), "c1 || Topic marker after a vowel.\nc2 || A noun.");
check("empty notes dropped", serializeBlankNotes(new Map([[1, ""], [2, "x"]])), "c2 || x");
check("normalize: case and spaces", normalizeTypedAnswer("  Hello   World "), "hello world");
check("normalize: decomposed Hangul", normalizeTypedAnswer("한"), "한");

printSection("Rendering: multiple choice");

const mcNote = note("multiple-choice", { choices, explanation: "가다 = to go.", question: "Which is present tense?" });
const mc = renderCard({ card: card("multiple-choice"), deckName: "Default", note: mcNote, notetype: byId("multiple-choice") });

check("one quiz", mc.quizzes.length, 1);
check("quiz kind", mc.quizzes[0].kind, "choice");
check("question has placeholder", mc.question.includes("[[quiz:0]]"), true);
check("answer reuses it through FrontSide", mc.answer.includes("[[quiz:0]]"), true);
check("answer has the explanation field", mc.answer.includes("가다 = to go."), true);
check("card generated", getTemplateIdsToGenerate(byId("multiple-choice"), mcNote).join(","), "card1");

const order = getQuizOrder(mc.quizzes[0], "seed-a");

check("order is a permutation", [...order].sort().join(","), "0,1,2,3");
check("order is deterministic", getQuizOrder(mc.quizzes[0], "seed-a").join(","), order.join(","));
check("fixed order", getQuizOrder({ ...mc.quizzes[0], isFixedOrder: true }, "seed-a").join(","), "0,1,2,3");

const orders = new Set(["a", "b", "c", "d", "e", "f", "g", "h"].map((seed) => getQuizOrder(mc.quizzes[0], seed).join(",")));

check("different seeds shuffle differently", orders.size > 1, true);

const mcQuestion = fillQuizPlaceholders(mc.question, { orders: [order], responses: null, side: "question", specs: mc.quizzes });

check("four radio buttons", (mcQuestion.match(/type="radio"/g) ?? []).length, 4);
check("number keys 1-4", (mcQuestion.match(/data-option-number="\d"/g) ?? []).length, 4);
check("no explanation on the question", mcQuestion.includes("Past tense"), false);
check("no correct marker on the question", /\[x\]|is-correct/.test(mcQuestion), false);
check("first displayed option is order[0]", mcQuestion.includes(`value="${order[0]}" data-quiz-input="0" data-option-number="1"`), true);

const right = { 0: { blanks: [], selected: [0] } };
const wrong = { 0: { blanks: [], selected: [1] } };

check("grade: correct", gradeQuiz(mc.quizzes[0], right[0])?.isCorrect, true);
check("grade: wrong", gradeQuiz(mc.quizzes[0], wrong[0])?.isCorrect, false);
check("grade: nothing chosen", gradeQuiz(mc.quizzes[0], null)?.isCorrect, false);

const mcAnswer = fillQuizPlaceholders(mc.answer, { orders: [order], responses: wrong, side: "answer", specs: mc.quizzes });

check("answer: result", mcAnswer.includes("✗ Incorrect"), true);
check("answer: every explanation", ["Present tense", "Past tense.", "Picture choice"].every((text) => mcAnswer.includes(text)), true);
check("answer: correct one marked", (mcAnswer.match(/is-correct/g) ?? []).length, 1);
check("answer: chosen one marked wrong", (mcAnswer.match(/quiz-option[^"]*is-wrong/g) ?? []).length, 1);
check("answer: your answer tag", (mcAnswer.match(/Your answer/g) ?? []).length, 1);
check("answer: same order as question", mcAnswer.indexOf(parsed[order[0]].text) < mcAnswer.indexOf(parsed[order[1]].text), true);

const keyAnswer = fillQuizPlaceholders(mc.answer, { orders: [order], responses: null, side: "answer", specs: mc.quizzes });

check("answer key: no result line", keyAnswer.includes("quiz-result"), false);
check("answer key: correct marked", keyAnswer.includes("is-correct"), true);

const sides = prepareCardSides(mc.question, mc.answer, null, { orders: [[0, 1, 2, 3]], responses: right, specs: mc.quizzes });

check("sound in a choice gets a play button", sides.questionHtml.includes("data-av=\"q0\""), true);
check("…and on the answer", sides.avItems.some((item) => item.key.startsWith("a")), true);

printSection("Rendering: select all that apply / don't apply");

const statements = "[x] 학교 is a noun || It means school.\n[ ] 가다 is a noun || It is a verb.\n[x] 먹다 is a verb";
const select = renderCard({ card: card("select-all"), deckName: "", note: note("select-all", { question: "True?", statements }), notetype: byId("select-all") });
const selectNot = renderCard({ card: card("select-all-not"), deckName: "", note: note("select-all-not", { question: "True?", statements }), notetype: byId("select-all-not") });

check("select kind", select.quizzes[0].kind, "select");
check("select-not kind", selectNot.quizzes[0].kind, "select-not");
check("instruction differs", selectNot.question.includes("do <b>not</b> apply"), true);
check("select: ticking the true ones", gradeQuiz(select.quizzes[0], { blanks: [], selected: [0, 2] })?.isCorrect, true);
check("select: one missed", gradeQuiz(select.quizzes[0], { blanks: [], selected: [0] })?.right, 2);
check("select-not: ticking the false one", gradeQuiz(selectNot.quizzes[0], { blanks: [], selected: [1] })?.isCorrect, true);
check("select-not: ticking the true ones is wrong", gradeQuiz(selectNot.quizzes[0], { blanks: [], selected: [0, 2] })?.right, 0);

const selectQuestion = fillQuizPlaceholders(select.question, { orders: [[0, 1, 2]], responses: null, side: "question", specs: select.quizzes });

check("checkboxes", (selectQuestion.match(/type="checkbox"/g) ?? []).length, 3);
check("no explanations on the question", selectQuestion.includes("It means school"), false);

const selectAnswer = fillQuizPlaceholders(select.answer, { orders: [[0, 1, 2]], responses: { 0: { blanks: [], selected: [0] } }, side: "answer", specs: select.quizzes });

check("select answer: score", selectAnswer.includes("2 of 3 statements right"), true);
check("select answer: per-line explanations", selectAnswer.includes("It means school.") && selectAnswer.includes("It is a verb."), true);
check("select answer: truth tags", (selectAnswer.match(/>Applies</g) ?? []).length, 2);
check("select answer: one row wrong", (selectAnswer.match(/quiz-mark is-bad/g) ?? []).length, 1);

const selectNotAnswer = fillQuizPlaceholders(selectNot.answer, { orders: [[0, 1, 2]], responses: { 0: { blanks: [], selected: [1] } }, side: "answer", specs: selectNot.quizzes });

check("select-not answer: all right", selectNotAnswer.includes("All 3 statements right"), true);
check("select-not answer: expected row is the false statement", (selectNotAnswer.match(/is-expected/g) ?? []).length, 1);

printSection("Rendering: fill in the blanks");

const blankNoteValue = "c1 || 는 after a vowel.\nc2 || A noun.\nc9 || Orphan note.";
const fill = renderCard({ card: card("fill-blanks"), deckName: "", note: note("fill-blanks", { blankNotes: blankNoteValue, explanation: "", text: blankText }), notetype: byId("fill-blanks") });

check("blanks and notes quizzes", fill.quizzes.map((quiz) => quiz.kind).join(","), "blanks,blank-notes");

const fillQuestion = fillQuizPlaceholders(fill.question, { orders: [[], []], responses: null, side: "question", specs: fill.quizzes });

check("three boxes", (fillQuestion.match(/class="quiz-blank"/g) ?? []).length, 3);
check("hint as placeholder", fillQuestion.includes("placeholder=\"noun\""), true);
check("answers not on the question", fillQuestion.includes("학생"), false);
check("surrounding text kept", fillQuestion.includes("이에요"), true);

const typedBlanks = { 0: { blanks: ["는", " 학생 ", "가"], selected: [] } };

check("grade blanks", gradeQuiz(fill.quizzes[0], typedBlanks[0])?.right, 2);
check("blank-notes have no grade", gradeQuiz(fill.quizzes[1], null), null);

const fillAnswer = fillQuizPlaceholders(fill.answer, { orders: [[], []], responses: typedBlanks, side: "answer", specs: fill.quizzes });

check("fill answer: score", fillAnswer.includes("2 of 3 blanks right"), true);
check("fill answer: wrong typing struck through", fillAnswer.includes("<s class=\"quiz-typed\">가</s>"), true);
check("fill answer: note beside its answer", /quiz-note[^>]*>.*?학생.*?A noun\./.test(fillAnswer), true);
check("fill answer: note for blank 1 marked wrong (one of two missed)", /quiz-note is-wrong"><span class="quiz-blank-number">1/.test(fillAnswer), true);
check("fill answer: orphan note hidden", fillAnswer.includes("Orphan note"), false);
check("empty explanation field shows nothing", fillAnswer.includes("class=\"explanation\""), false);

const noBlanks = renderCard({ card: card("fill-blanks"), deckName: "", note: note("fill-blanks", { text: "no blanks here" }), notetype: byId("fill-blanks") });

check("no blanks: error shown", fillQuizPlaceholders(noBlanks.question, { orders: [[]], responses: null, side: "question", specs: noBlanks.quizzes }).includes("no blanks"), true);

printSection("Type in the answer");

const typeCard = renderCard({ card: card("type-answer"), deckName: "", note: note("type-answer", { answer: "먹다", explanation: "Dictionary form.", question: "to eat" }), notetype: byId("type-answer") });

check("type field", typeCard.typeAnswerField?.fieldName, "Answer");
check("no quizzes", typeCard.quizzes.length, 0);
check("explanation on the back", typeCard.answer.includes("Dictionary form."), true);
check("typed correct", isTypedAnswerCorrect("먹다", " 먹다 "), true);
check("typed wrong", isTypedAnswerCorrect("먹다", "먹어"), false);
check("typed empty", isTypedAnswerCorrect("먹다", ""), false);

printSection("Whole-card grade");

check("all right", gradeCard(mc.quizzes, right, null), true);
check("quiz wrong", gradeCard(mc.quizzes, wrong, null), false);
check("typed wrong", gradeCard(mc.quizzes, right, false), false);
check("nothing to grade", gradeCard([], {}, null), null);
check("typed only", gradeCard([], {}, true), true);
check("previews are not graded", gradeCard(mc.quizzes, null, null), null);

printSection("Frame responses");

const cleaned = parseFrameResponses({ "0": { blanks: ["a", 5], selected: [1, -1, "2", 3.5, 2] }, "x": {}, "-1": { selected: [1] }, "1": null });

check("bad keys dropped", Object.keys(cleaned).join(","), "0");
check("non-strings blanked", cleaned[0].blanks.join("|"), "a|");
check("only whole indexes", cleaned[0].selected.join(","), "1,2");
check("garbage", Object.keys(parseFrameResponses("nope")).length, 0);

printSection("Fields, validation, export");

const mcRoles = getQuizFieldRoles(byId("multiple-choice"));

check("choices role", mcRoles.get("choices")?.kind, "choices");
const choicesRole = mcRoles.get("choices");

check("single answer", choicesRole?.kind === "choices" && choicesRole.isSingleAnswer, true);
check("question is plain", mcRoles.has("question"), false);

const fillRoles = getQuizFieldRoles(byId("fill-blanks"));

check("blanks role", fillRoles.get("text")?.kind, "blanks");
check("notes paired with the text", fillRoles.get("blankNotes")?.kind === "blank-notes" && (fillRoles.get("blankNotes") as { blanksFieldId: string }).blanksFieldId, "text");
check("select is multi-answer", getQuizFieldRoles(byId("select-all-not")).get("statements")?.kind === "choices" && (getQuizFieldRoles(byId("select-all-not")).get("statements") as { isSingleAnswer: boolean }).isSingleAnswer, false);

check("valid MC", validateQuizValues(byId("multiple-choice"), { choices }).length, 0);
check("MC with no tick", validateQuizValues(byId("multiple-choice"), { choices: "[ ] a\n[ ] b" })[0], "Tick the correct choice in Choices.");
check("MC with two ticks", validateQuizValues(byId("multiple-choice"), { choices: "[x] a\n[x] b" }).length, 1);
check("MC with one choice", validateQuizValues(byId("multiple-choice"), { choices: "[x] a" })[0], "Choices needs at least two choices.");
check("select may have no true statements", validateQuizValues(byId("select-all"), { statements: "[ ] a\n[ ] b" }).length, 0);
check("explanation without text", validateQuizValues(byId("select-all"), { statements: "[ ] a\n[ ]  || why" }).length, 1);
check("blanks needed", validateQuizValues(byId("fill-blanks"), { text: "plain" }).length, 1);
check("empty blank", validateQuizValues(byId("fill-blanks"), { text: "a {{c1::}}" })[0], "A blank in Text is empty.");
check("plain notetype has nothing to check", validateQuizValues(byId("basic"), { front: "x" }).length, 0);

check("MC not exportable to Anki", usesQuizFilters(byId("multiple-choice")), true);
check("fill-blanks not exportable", usesQuizFilters(byId("fill-blanks")), true);
check("type-answer exportable", usesQuizFilters(byId("type-answer")), false);
check("basic exportable", usesQuizFilters(byId("basic")), false);

check("example MC value is valid", validateQuizValues(byId("multiple-choice"), { choices: buildExampleQuizValue(mcRoles.get("choices")!, "Choices") }).length, 0);
check("example blanks value is valid", validateQuizValues(byId("fill-blanks"), { text: buildExampleQuizValue({ kind: "blanks" }, "Text") }).length, 0);

printSection("Template options");

const fixedType: FlashcardNotetype = {
    ...byId("multiple-choice"),
    templates: [{ ...byId("multiple-choice").templates[0], questionFormat: "{{choice fixed:Choices}}" }],
};
const fixed = renderCard({ card: card("multiple-choice"), deckName: "", note: mcNote, notetype: fixedType });

check("fixed option read", fixed.quizzes[0].isFixedOrder, true);
check("rename keeps the option", renameFieldInTemplate("{{choice fixed:Choices}}", "Choices", "Options"), "{{choice fixed:Options}}");
check("renamed field is still a choice list", getQuizFieldRoles({ ...fixedType, fields: fixedType.fields.map((field) => (field.id === "choices" ? { ...field, name: "Options" } : field)), templates: [{ ...fixedType.templates[0], questionFormat: "{{choice fixed:Options}}" }] }).get("choices")?.kind, "choices");

const shared: QuizSpec[] = [];

check("an unknown placeholder is left alone", fillQuizPlaceholders("[[quiz:3]]", { orders: [], responses: null, side: "question", specs: shared }), "[[quiz:3]]");

console.log(`\nRan ${checkCount} checks.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} quiz check(s) failed.`);
}

console.log("All quiz checks passed.");
