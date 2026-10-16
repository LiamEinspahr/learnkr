import { getSeededFraction } from "../../../lib/seededRandom";
import { escapeHtml } from "../template/TemplateRenderer";
import { normalizeTypedAnswer, parseBlankNotes, parseBlanks, parseChoiceList, replaceBlanks } from "./QuizFormat";
import type { Blank, ChoiceItem } from "./QuizFormat";

/* Interactive cards: multiple choice, select all that apply / don't apply, and fill in the
blanks. A template asks for one with a filter, the way {{type:Field}} asks for a type-in box:

    {{choice:Choices}}        one correct answer, radio buttons
    {{select:Statements}}     tick every statement that applies
    {{select-not:Statements}} tick every statement that does not apply
    {{blanks:Text}}           a box for every {{c1::…}} in the text
    {{blank-notes:Notes}}     the per-blank explanations, next to each blank's answer

Choices are shuffled each time the card is shown; "choice fixed" / "select fixed" keep them in the
order written. The renderer leaves a [[quiz:N]] placeholder and a QuizSpec; this module turns the
placeholder into controls on the question and into the marked result, with every explanation, on
the answer. The card frame reports what was chosen or typed, so the result is computed here, not
by script inside the card. */

export type QuizKind = "choice" | "select" | "select-not" | "blanks" | "blank-notes";

export const QUIZ_KINDS: ReadonlySet<string> = new Set<QuizKind>(["choice", "select", "select-not", "blanks", "blank-notes"]);

export type QuizSpec = {
    fieldName: string;
    isFixedOrder: boolean;
    kind: QuizKind;
    /* The field's stored value. The review screen points its media at Storage before rendering. */
    value: string;
};

/* What was answered: chosen item indexes (in written order) or the text typed into each blank. */
export type QuizResponse = { blanks: string[]; selected: number[] };

/* Keyed by the quiz's index in the card's spec list. Null means "show the answer key" — the
previews, where nothing was answered. */
export type QuizResponses = Record<number, QuizResponse> | null;

export type QuizGrade = { isCorrect: boolean; right: number; total: number };

const EMPTY_RESPONSE: QuizResponse = { blanks: [], selected: [] };

export function isChoiceKind(kind: QuizKind): boolean {
    return kind === "choice" || kind === "select" || kind === "select-not";
}

/* The display order of a choice list. Seeded, so the answer side lists the choices in the order
the question showed them. */
export function getQuizOrder(spec: QuizSpec, seed: string): number[] {
    const order = isChoiceKind(spec.kind) ? parseChoiceList(spec.value).map((_item, index) => index) : [];

    if (spec.isFixedOrder) {
        return order;
    }

    for (let index = order.length - 1; index > 0; index -= 1) {
        const swapWith = Math.floor(getSeededFraction(`${seed}:${spec.fieldName}:${index}`) * (index + 1));

        [order[index], order[swapWith]] = [order[swapWith], order[index]];
    }

    return order;
}

/* Whether an item should be ticked: correct choices, statements that apply — or, for
select-not, statements that do not. */
function isExpected(kind: QuizKind, item: ChoiceItem): boolean {
    return kind === "select-not" ? !item.isMarked : item.isMarked;
}

function isBlankRight(blank: Blank, typed: string | undefined): boolean {
    return typed !== undefined && normalizeTypedAnswer(typed) !== "" && normalizeTypedAnswer(typed) === normalizeTypedAnswer(blank.answer);
}

/* Null for quizzes with nothing to mark (blank-notes, or a list with no items). */
export function gradeQuiz(spec: QuizSpec, response: QuizResponse | null): QuizGrade | null {
    const answered = response ?? EMPTY_RESPONSE;

    if (spec.kind === "choice") {
        const items = parseChoiceList(spec.value);

        if (items.length === 0) {
            return null;
        }

        const isCorrect = answered.selected.length === 1 && items[answered.selected[0]]?.isMarked === true;

        return { isCorrect, right: isCorrect ? 1 : 0, total: 1 };
    }

    if (spec.kind === "select" || spec.kind === "select-not") {
        const items = parseChoiceList(spec.value);

        if (items.length === 0) {
            return null;
        }

        const chosen = new Set(answered.selected);
        const right = items.filter((item, index) => chosen.has(index) === isExpected(spec.kind, item)).length;

        return { isCorrect: right === items.length, right, total: items.length };
    }

    if (spec.kind === "blanks") {
        const blanks = parseBlanks(spec.value);

        if (blanks.length === 0) {
            return null;
        }

        const right = blanks.filter((blank) => isBlankRight(blank, answered.blanks[blank.index])).length;

        return { isCorrect: right === blanks.length, right, total: blanks.length };
    }

    return null;
}

/* Correct only when every quiz on the card (and the type-in box, if any) was answered right.
Null when the card has nothing that can be marked. */
export function gradeCard(specs: QuizSpec[], responses: QuizResponses, typedIsCorrect: boolean | null): boolean | null {
    if (responses === null) {
        return null;
    }

    const grades = specs.map((spec, index) => gradeQuiz(spec, responses[index] ?? null)).filter((grade) => grade !== null);

    if (grades.length === 0 && typedIsCorrect === null) {
        return null;
    }

    return grades.every((grade) => grade.isCorrect) && typedIsCorrect !== false;
}

/* ---------------- question side ---------------- */

const OPTION_KEYS = 9;

function renderOptionsQuestion(spec: QuizSpec, index: number, order: number[]): string {
    const items = parseChoiceList(spec.value);

    if (items.length === 0) {
        return `<div class="anki-template-error">{{${spec.kind}:${escapeHtml(spec.fieldName)}}}: no choices</div>`;
    }

    const inputType = spec.kind === "choice" ? "radio" : "checkbox";
    const options = order.map((itemIndex, position) => {
        const key = position < OPTION_KEYS ? `<span class="quiz-key">${position + 1}</span>` : "";

        return `<label class="quiz-option"><input type="${inputType}" name="quiz-${index}" value="${itemIndex}" data-quiz-input="${index}"${position < OPTION_KEYS ? ` data-option-number="${position + 1}"` : ""}>${key}<span class="quiz-text">${items[itemIndex].text}</span></label>`;
    });

    return `<div class="quiz quiz-${spec.kind}" data-quiz="${index}">${options.join("")}</div>`;
}

/* Roughly as wide as the answer (Hangul counts double), so the box does not give away more than
a printed worksheet would. */
function blankWidth(answer: string): number {
    const width = [...normalizeTypedAnswer(answer)].reduce((sum, character) => sum + (character.charCodeAt(0) >= 0x1100 ? 2 : 1), 0);

    return Math.min(30, Math.max(5, width + 2));
}

function renderBlanksQuestion(spec: QuizSpec, index: number): string {
    const blanks = parseBlanks(spec.value);

    if (blanks.length === 0) {
        return `<div class="anki-template-error">{{blanks:${escapeHtml(spec.fieldName)}}}: no blanks — mark them like {{c1::answer}}</div>`;
    }

    const html = replaceBlanks(spec.value, (blank) => {
        const hint = blank.hint ? ` placeholder="${escapeHtml(blank.hint).replace(/"/g, "&quot;")}"` : "";

        return `<input type="text" class="quiz-blank" data-quiz-input="${index}" data-blank="${blank.index}"${hint} autocomplete="off" autocapitalize="off" spellcheck="false" style="width: ${blankWidth(blank.answer)}ch">`;
    });

    return `<div class="quiz quiz-blanks" data-quiz="${index}">${html}</div>`;
}

export function renderQuizQuestion(spec: QuizSpec, index: number, order: number[]): string {
    if (isChoiceKind(spec.kind)) {
        return renderOptionsQuestion(spec, index, order);
    }

    if (spec.kind === "blanks") {
        return renderBlanksQuestion(spec, index);
    }

    return "";
}

/* ---------------- answer side ---------------- */

function renderResult(grade: QuizGrade | null, noun: string): string {
    if (!grade) {
        return "";
    }

    const text = grade.total === 1
        ? grade.isCorrect ? "Correct" : "Incorrect"
        : grade.isCorrect ? `All ${grade.total} ${noun} right` : `${grade.right} of ${grade.total} ${noun} right`;

    return `<div class="quiz-result ${grade.isCorrect ? "is-right" : "is-wrong"}">${grade.isCorrect ? "✓" : "✗"} ${text}</div>`;
}

function renderExplanation(explanation: string): string {
    return explanation ? `<div class="quiz-explanation">${explanation}</div>` : "";
}

function renderChoiceAnswer(spec: QuizSpec, order: number[], response: QuizResponse | null): string {
    const items = parseChoiceList(spec.value);
    const chosen = new Set(response?.selected ?? []);
    const options = order.map((itemIndex) => {
        const item = items[itemIndex];
        const isChosen = chosen.has(itemIndex);
        const classes = ["quiz-option", item.isMarked ? "is-correct" : "", isChosen ? "is-chosen" : "", isChosen && !item.isMarked ? "is-wrong" : ""];
        const mark = item.isMarked ? `<span class="quiz-mark is-good">✓</span>` : isChosen ? `<span class="quiz-mark is-bad">✗</span>` : `<span class="quiz-mark"></span>`;
        const tag = isChosen ? `<span class="quiz-tag">Your answer</span>` : "";

        return `<div class="${classes.filter(Boolean).join(" ")}">${mark}<div class="quiz-body"><span class="quiz-text">${item.text}</span>${tag}${renderExplanation(item.explanation)}</div></div>`;
    });

    return `${response ? renderResult(gradeQuiz(spec, response), "") : ""}${options.join("")}`;
}

function renderSelectAnswer(spec: QuizSpec, order: number[], response: QuizResponse | null): string {
    const items = parseChoiceList(spec.value);
    const chosen = new Set(response?.selected ?? []);
    const options = order.map((itemIndex) => {
        const item = items[itemIndex];
        const shouldTick = isExpected(spec.kind, item);
        const isChosen = chosen.has(itemIndex);
        const isRight = isChosen === shouldTick;
        const classes = ["quiz-option", shouldTick ? "is-expected" : "", response ? (isRight ? "is-right" : "is-wrong") : ""];
        const mark = response
            ? `<span class="quiz-mark ${isRight ? "is-good" : "is-bad"}">${isRight ? "✓" : "✗"}</span>`
            : `<span class="quiz-mark ${shouldTick ? "is-good" : ""}">${shouldTick ? "✓" : ""}</span>`;
        const box = response ? `<span class="quiz-box" title="${isChosen ? "You ticked this" : "You left this unticked"}">${isChosen ? "☑" : "☐"}</span>` : "";
        const tag = `<span class="quiz-tag">${item.isMarked ? "Applies" : "Doesn't apply"}</span>`;

        return `<div class="${classes.filter(Boolean).join(" ")}">${mark}${box}<div class="quiz-body"><span class="quiz-text">${item.text}</span>${tag}${renderExplanation(item.explanation)}</div></div>`;
    });

    return `${response ? renderResult(gradeQuiz(spec, response), "statements") : ""}${options.join("")}`;
}

function renderBlanksAnswer(spec: QuizSpec, response: QuizResponse | null): string {
    const html = replaceBlanks(spec.value, (blank) => {
        const number = `<sup class="quiz-blank-number">${blank.clozeNumber}</sup>`;
        const typed = response?.blanks[blank.index] ?? "";

        if (!response) {
            return `<span class="quiz-blank-result is-key">${number}${blank.answer}</span>`;
        }

        if (isBlankRight(blank, typed)) {
            return `<span class="quiz-blank-result is-right">${number}${blank.answer}</span>`;
        }

        const wrong = typed.trim() === "" ? "" : `<s class="quiz-typed">${escapeHtml(typed.trim())}</s> `;

        return `<span class="quiz-blank-result is-wrong">${number}${wrong}<span class="quiz-expected">${blank.answer}</span></span>`;
    });

    return `${response ? renderResult(gradeQuiz(spec, response), "blanks") : ""}<div class="quiz-blanks-text">${html}</div>`;
}

/* The per-blank explanations, each beside the answer it explains. They pair with the card's
{{blanks:…}} quiz by cloze number; without one, they are listed by number alone. */
function renderBlankNotes(spec: QuizSpec, specs: QuizSpec[], responses: QuizResponses): string {
    const notes = parseBlankNotes(spec.value);

    if (notes.size === 0) {
        return "";
    }

    const blanksIndex = specs.findIndex((candidate) => candidate.kind === "blanks");
    const blanks = blanksIndex >= 0 ? parseBlanks(specs[blanksIndex].value) : [];
    const response = blanksIndex >= 0 && responses ? responses[blanksIndex] ?? EMPTY_RESPONSE : null;
    /* A note whose blank was deleted from the text is not shown. */
    const entries = [...notes.entries()]
        .filter(([clozeNumber]) => blanksIndex < 0 || blanks.some((blank) => blank.clozeNumber === clozeNumber))
        .sort(([a], [b]) => a - b);

    if (entries.length === 0) {
        return "";
    }

    const items = entries.map(([clozeNumber, note]) => {
        const matching = blanks.filter((blank) => blank.clozeNumber === clozeNumber);
        const answer = matching.map((blank) => blank.answer).join(", ");
        const status = response && matching.length > 0
            ? matching.every((blank) => isBlankRight(blank, response.blanks[blank.index])) ? " is-right" : " is-wrong"
            : "";

        return `<li class="quiz-note${status}"><span class="quiz-blank-number">${clozeNumber}</span><div class="quiz-body">${answer ? `<span class="quiz-note-answer">${answer}</span>` : ""}${renderExplanation(note)}</div></li>`;
    });

    return `<ol class="quiz quiz-notes">${items.join("")}</ol>`;
}

export function renderQuizAnswer(
    spec: QuizSpec,
    index: number,
    order: number[],
    specs: QuizSpec[],
    responses: QuizResponses
): string {
    const response = responses ? responses[index] ?? EMPTY_RESPONSE : null;

    if (spec.kind === "blank-notes") {
        return renderBlankNotes(spec, specs, responses);
    }

    if (isChoiceKind(spec.kind) && parseChoiceList(spec.value).length === 0) {
        return renderOptionsQuestion(spec, index, order);
    }

    const body = spec.kind === "choice"
        ? renderChoiceAnswer(spec, order, response)
        : spec.kind === "blanks"
            ? renderBlanksAnswer(spec, response)
            : renderSelectAnswer(spec, order, response);

    return `<div class="quiz quiz-${spec.kind} quiz-graded">${body}</div>`;
}

/* ---------------- placeholders ---------------- */

export type QuizPlaceholderInput = {
    orders: number[][];
    responses: QuizResponses;
    side: "question" | "answer";
    specs: QuizSpec[];
};

export function fillQuizPlaceholders(html: string, input: QuizPlaceholderInput): string {
    return html.replace(/\[\[quiz:(\d+)\]\]/g, (whole, indexText: string) => {
        const index = Number(indexText);
        const spec = input.specs[index];

        if (!spec) {
            return whole;
        }

        const order = input.orders[index] ?? getQuizOrder({ ...spec, isFixedOrder: true }, "");

        return input.side === "question"
            ? renderQuizQuestion(spec, index, order)
            : renderQuizAnswer(spec, index, order, input.specs, input.responses);
    });
}

/* The card frame's report, checked field by field: it comes from a document that also runs the
card's own template script. */
export function parseFrameResponses(raw: unknown): Record<number, QuizResponse> {
    const responses: Record<number, QuizResponse> = {};

    if (!raw || typeof raw !== "object") {
        return responses;
    }

    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
        const index = Number(key);

        if (!Number.isInteger(index) || index < 0 || !value || typeof value !== "object") {
            continue;
        }

        const { blanks, selected } = value as { blanks?: unknown; selected?: unknown };

        responses[index] = {
            blanks: Array.isArray(blanks) ? blanks.map((text) => (typeof text === "string" ? text.slice(0, 500) : "")) : [],
            selected: Array.isArray(selected) ? selected.filter((item): item is number => Number.isInteger(item) && item >= 0) : [],
        };
    }

    return responses;
}
