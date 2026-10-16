import type { FlashcardCard } from "../../structure/FlashcardCard";
import type { FlashcardNote } from "../../structure/FlashcardNote";
import type { FlashcardNotetype, FlashcardTemplate } from "../../structure/FlashcardNotetype";
import { getFieldsByName, getTemplateForCard } from "./CardGeneration";
import { isFieldEmpty, parseTemplate } from "./TemplateParser";
import type { TemplateNode } from "./TemplateParser";
import type { QuizKind, QuizSpec } from "../quiz/QuizRendering";

/* Card rendering: template + fields → question and answer HTML, following Anki's template
language. Ported from the Anki clone, where it rendered real Anki collections, including
custom notetypes whose templates carry their own JavaScript.

Three placeholder conventions leave this module for the card frame to finish:
- [[type:Field]] marks where a type-in-the-answer box (question) or the comparison (answer) goes;
- [[quiz:N]] marks a multiple-choice, select-all or fill-in-the-blanks quiz (cycle/quiz), drawn as
  controls on the question and as the marked result on the answer;
- audio carried onto the answer by {{FrontSide}} is re-tagged [sound-q:…] / [anki:tts-q…], so the
  answer side autoplays only its own audio while a replay can still include the question's. */

export type TypeAnswerField = {
    fieldName: string;
    isCloze: boolean;
};

export type RenderedCard = {
    answer: string;
    css: string;
    question: string;
    /* The quizzes the [[quiz:N]] placeholders refer to, shared by both sides. */
    quizzes: QuizSpec[];
    typeAnswerField: TypeAnswerField | null;
};

type RenderContext = {
    cardOrdinal: number;
    deckName: string;
    flag: number;
    frontSide: string | null;
    isQuestion: boolean;
    notetypeName: string;
    /* Shared by the question and answer contexts, so {{FrontSide}} and a quiz repeated on the back
    refer to the same quiz. */
    quizzes: QuizSpec[];
    tags: string;
    templateName: string;
    typeAnswerField: TypeAnswerField | null;
};

export function stripHtml(html: string): string {
    return html
        .replace(/<style[\s\S]*?<\/style>/gi, "")
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/<[^>]*>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, "\"")
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, "&");
}

export function escapeHtml(text: string): string {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttribute(text: string): string {
    return escapeHtml(text).replace(/"/g, "&quot;");
}

/* ---------------- cloze ---------------- */

/* Cloze text parsed into a tree, so nested deletions ({{c1::outer {{c2::inner}}}}) render the
way Anki 2.1.56+ renders them: the active one hidden, its enclosing text visible. */
type ClozeNode = string | { children: ClozeNode[]; hint: string | null; ordinal: number };

function parseCloze(text: string): ClozeNode[] {
    const root: { children: ClozeNode[] } = { children: [] };
    const stack: Array<{ children: ClozeNode[]; hint: string | null; ordinal: number }> = [];
    const pattern = /\{\{c(\d+)::|\}\}/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    const top = () => (stack.length > 0 ? stack[stack.length - 1] : root);

    while ((match = pattern.exec(text)) !== null) {
        if (match.index > lastIndex) {
            top().children.push(text.slice(lastIndex, match.index));
        }

        lastIndex = pattern.lastIndex;

        if (match[0] !== "}}") {
            stack.push({ children: [], hint: null, ordinal: Number(match[1]) });
            continue;
        }

        const node = stack.pop();

        if (!node) {
            top().children.push("}}");
            continue;
        }

        /* The hint is whatever follows the last "::" in the deletion's final text run. */
        const tail = node.children[node.children.length - 1];

        if (typeof tail === "string") {
            const hintIndex = tail.lastIndexOf("::");

            if (hintIndex >= 0) {
                node.hint = tail.slice(hintIndex + 2);
                node.children[node.children.length - 1] = tail.slice(0, hintIndex);
            }
        }

        top().children.push(node);
    }

    if (lastIndex < text.length) {
        top().children.push(text.slice(lastIndex));
    }

    /* An unclosed deletion is shown as the literal text it was written as. */
    while (stack.length > 0) {
        const node = stack.pop()!;

        top().children.push(`{{c${node.ordinal}::`, ...node.children);
    }

    return root.children;
}

function containsOrdinal(node: ClozeNode, ordinal: number): boolean {
    if (typeof node === "string") {
        return false;
    }

    return node.ordinal === ordinal || node.children.some((child) => containsOrdinal(child, ordinal));
}

function plainClozeText(nodes: ClozeNode[]): string {
    return nodes.map((node) => (typeof node === "string" ? node : plainClozeText(node.children))).join("");
}

function renderClozeNodes(nodes: ClozeNode[], ordinal: number, isQuestion: boolean): string {
    let html = "";

    for (const node of nodes) {
        if (typeof node === "string") {
            html += node;
            continue;
        }

        if (node.ordinal === ordinal) {
            const revealed = renderClozeNodes(node.children, ordinal, false);

            html += isQuestion
                ? `<span class="cloze" data-cloze="${escapeAttribute(revealed)}" data-ordinal="${node.ordinal}">[${node.hint ?? "..."}]</span>`
                : `<span class="cloze" data-ordinal="${node.ordinal}">${revealed}</span>`;
            continue;
        }

        const inner = renderClozeNodes(node.children, ordinal, isQuestion);

        html += containsOrdinal(node, ordinal)
            ? inner
            : `<span class="cloze-inactive" data-ordinal="${node.ordinal}">${inner}</span>`;
    }

    return html;
}

/* An empty string when the text has no deletion with this ordinal. */
export function renderCloze(text: string, ordinal: number, isQuestion: boolean): string {
    const nodes = parseCloze(text);

    if (!nodes.some((node) => containsOrdinal(node, ordinal))) {
        return "";
    }

    return renderClozeNodes(nodes, ordinal, isQuestion);
}

/* The text of the active deletion(s), which is what a cloze type-in answer is compared with. */
export function getClozeAnswerText(text: string, ordinal: number): string {
    const found: string[] = [];
    const walk = (nodes: ClozeNode[]): void => {
        for (const node of nodes) {
            if (typeof node === "string") {
                continue;
            }

            if (node.ordinal === ordinal) {
                found.push(plainClozeText(node.children));
            } else {
                walk(node.children);
            }
        }
    };

    walk(parseCloze(text));

    return found.join(", ");
}

/* ---------------- filters ---------------- */

/* Furigana is written "漢字[かんじ]"; a leading space separates a reading from the word before. */
function mapFurigana(text: string, render: (base: string, reading: string) => string): string {
    return text.replace(/ ?([^ >]+?)\[(.+?)\]/g, (_match, base: string, reading: string) => render(base, reading));
}

function hashText(text: string): number {
    let hash = 0;

    for (let index = 0; index < text.length; index += 1) {
        hash = (hash * 31 + text.charCodeAt(index)) | 0;
    }

    return Math.abs(hash);
}

function renderHint(text: string, fieldName: string): string {
    if (isFieldEmpty(text)) {
        return "";
    }

    const id = `hint${hashText(fieldName + text)}`;

    return `<a class="hint" href="#" onclick="this.style.display='none';document.getElementById('${id}').style.display='block';return false;" draggable="false">${escapeHtml(fieldName)}</a><div id="${id}" class="hint" style="display: none">${text}</div>`;
}

function registerQuiz(context: RenderContext, spec: QuizSpec): string {
    let index = context.quizzes.findIndex((existing) => existing.kind === spec.kind && existing.fieldName === spec.fieldName);

    if (index < 0) {
        context.quizzes.push(spec);
        index = context.quizzes.length - 1;
    }

    return `[[quiz:${index}]]`;
}

function applyFilters(value: string, filters: string[], fieldName: string, context: RenderContext): string {
    let text = value;

    for (const filter of filters) {
        const [name, ...args] = filter.split(" ");

        switch (name) {
            case "text":
                text = stripHtml(text);
                break;
            case "cloze":
                text = renderCloze(text, context.cardOrdinal, context.isQuestion);
                break;
            case "cloze-only":
                text = getClozeAnswerText(text, context.cardOrdinal);
                break;
            case "type": {
                const isCloze = filters.includes("cloze");

                context.typeAnswerField = { fieldName, isCloze };

                return `[[type:${isCloze ? "cloze:" : ""}${fieldName}]]`;
            }
            case "choice":
            case "select":
            case "select-not":
            case "blanks":
            case "blank-notes":
                return registerQuiz(context, { fieldName, isFixedOrder: args.includes("fixed"), kind: name as QuizKind, value: text });
            case "hint":
                text = renderHint(text, fieldName);
                break;
            case "furigana":
                text = mapFurigana(text, (base, reading) => `<ruby><rb>${base}</rb><rt>${reading}</rt></ruby>`);
                break;
            case "kana":
                text = mapFurigana(text, (_base, reading) => reading);
                break;
            case "kanji":
                text = mapFurigana(text, (base) => base);
                break;
            case "tts": {
                const language = args[0] ?? "";
                const options = args.slice(1).join(" ");

                text = `[anki:tts lang=${language}${options ? ` ${options}` : ""}]${stripHtml(text)}[/anki:tts]`;
                break;
            }
            default:
                /* Unknown filters (Anki add-on filters) pass the text through unchanged, as Anki
                does, rather than failing the whole card. */
                break;
        }
    }

    return text;
}

/* ---------------- rendering ---------------- */

function isNonEmpty(fieldName: string, fieldsByName: Record<string, string>, context: RenderContext): boolean {
    if (fieldName in fieldsByName) {
        return !isFieldEmpty(fieldsByName[fieldName]);
    }

    if (fieldName === "Tags") {
        return context.tags.trim() !== "";
    }

    if (fieldName === "FrontSide") {
        return Boolean(context.frontSide);
    }

    return false;
}

function renderReplacement(
    node: Extract<TemplateNode, { kind: "replacement" }>,
    fieldsByName: Record<string, string>,
    context: RenderContext
): string {
    let value: string;

    switch (node.fieldName) {
        case "FrontSide":
            return context.frontSide ?? "";
        case "Tags":
            value = context.tags;
            break;
        case "Type":
            value = context.notetypeName;
            break;
        case "Deck":
            value = context.deckName;
            break;
        case "Subdeck":
            value = context.deckName.split("::").pop() ?? "";
            break;
        case "Card":
            value = context.templateName;
            break;
        case "CardFlag":
            value = context.flag ? `flag${context.flag}` : "";
            break;
        default:
            if (!(node.fieldName in fieldsByName)) {
                const written = [...node.filters].reverse().concat(node.fieldName).join(":");

                return `<div class="anki-template-error">{{${escapeHtml(written)}}}: unknown field</div>`;
            }

            value = fieldsByName[node.fieldName];
    }

    return applyFilters(value, node.filters, node.fieldName, context);
}

function renderNodes(nodes: TemplateNode[], fieldsByName: Record<string, string>, context: RenderContext): string {
    let html = "";

    for (const node of nodes) {
        if (node.kind === "text") {
            html += node.text;
            continue;
        }

        if (node.kind === "replacement") {
            html += renderReplacement(node, fieldsByName, context);
            continue;
        }

        if (isNonEmpty(node.fieldName, fieldsByName, context) !== node.isNegated) {
            html += renderNodes(node.children, fieldsByName, context);
        }
    }

    return html;
}

export function renderTemplateText(
    source: string,
    fieldsByName: Record<string, string>,
    context: RenderContext
): string {
    return renderNodes(parseTemplate(source), fieldsByName, context);
}

function getCardOrdinal(notetype: FlashcardNotetype, card: FlashcardCard): number {
    if (notetype.kind === "cloze") {
        return Number(card.templateId.replace(/^c/, "")) || 1;
    }

    return notetype.templates.findIndex((template) => template.id === card.templateId) + 1;
}

/* Renders both sides of a card. fieldsByName overrides the note's own fields — engine cards
pass their generated output here — and defaults to the note's stored values. */
export function renderCard(input: {
    card: FlashcardCard;
    deckName: string;
    fieldsByName?: Record<string, string>;
    note: FlashcardNote;
    notetype: FlashcardNotetype;
}): RenderedCard {
    const { card, notetype, note } = input;
    const template: FlashcardTemplate | null = getTemplateForCard(notetype, card);
    const fieldsByName = input.fieldsByName ?? getFieldsByName(notetype, note);

    if (!template) {
        const message = `<div class="anki-template-error">This card's template no longer exists.</div>`;

        return { answer: message, css: notetype.css, question: message, quizzes: [], typeAnswerField: null };
    }

    const cardOrdinal = getCardOrdinal(notetype, card);
    const quizzes: QuizSpec[] = [];
    const baseContext: Omit<RenderContext, "frontSide" | "isQuestion" | "typeAnswerField"> = {
        cardOrdinal,
        quizzes,
        deckName: input.deckName,
        flag: card.flag,
        notetypeName: notetype.name,
        tags: note.tags.join(" "),
        templateName: notetype.kind === "cloze" ? `Cloze ${cardOrdinal}` : template.name,
    };
    const questionContext: RenderContext = { ...baseContext, frontSide: null, isQuestion: true, typeAnswerField: null };
    const question = renderTemplateText(template.questionFormat, fieldsByName, questionContext);
    const frontSide = question
        .replace(/\[\[type:[^\]]+\]\]/g, "")
        .replace(/\[sound:/g, "[sound-q:")
        .replace(/\[anki:tts/g, "[anki:tts-q")
        .replace(/\[\/anki:tts\]/g, "[/anki:tts-q]");
    const answerContext: RenderContext = { ...baseContext, frontSide, isQuestion: false, typeAnswerField: null };
    const answer = renderTemplateText(template.answerFormat, fieldsByName, answerContext);

    return {
        answer,
        css: notetype.css,
        question,
        quizzes,
        typeAnswerField: questionContext.typeAnswerField ?? answerContext.typeAnswerField,
    };
}

/* The text a type-in answer is checked against: the field itself, or for {{type:cloze:Text}}
the active deletion. */
export function getTypeAnswerExpected(
    notetype: FlashcardNotetype,
    note: FlashcardNote,
    card: FlashcardCard,
    field: TypeAnswerField
): string {
    const value = getFieldsByName(notetype, note)[field.fieldName] ?? "";

    return field.isCloze ? getClozeAnswerText(value, getCardOrdinal(notetype, card)) : value;
}

/* Whether a typed answer matches exactly — the same test that turns the whole comparison green. */
export function isTypedAnswerCorrect(expected: string, provided: string): boolean {
    const want = stripHtml(expected).normalize("NFC").trim();

    return want !== "" && provided.normalize("NFC").trim() === want;
}

/* Character diff of a typed answer against the expected one, in Anki's style: what was typed on
top (correct green, wrong red, missing grey dashes), the expected answer underneath. */
export function compareTypedAnswer(expected: string, provided: string): string {
    const want = [...stripHtml(expected).normalize("NFC").trim()];
    const got = [...provided.normalize("NFC").trim()];

    if (got.length === 0) {
        return `<code id="typeans">${escapeHtml(want.join(""))}</code>`;
    }

    if (got.join("") === want.join("")) {
        return `<code id="typeans"><span class="typeGood">${escapeHtml(want.join(""))}</span></code>`;
    }

    /* Longest common subsequence decides which characters line up. */
    const table = Array.from({ length: got.length + 1 }, () => new Int32Array(want.length + 1));

    for (let i = got.length - 1; i >= 0; i -= 1) {
        for (let j = want.length - 1; j >= 0; j -= 1) {
            table[i][j] = got[i] === want[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
        }
    }

    const span = (className: string, text: string) => `<span class="${className}">${escapeHtml(text)}</span>`;
    let typed = "";
    let correct = "";
    let i = 0;
    let j = 0;

    while (i < got.length || j < want.length) {
        if (i < got.length && j < want.length && got[i] === want[j]) {
            typed += span("typeGood", got[i]);
            correct += span("typeGood", want[j]);
            i += 1;
            j += 1;
        } else if (j < want.length && (i >= got.length || table[i][j + 1] >= table[i + 1][j])) {
            typed += span("typeMissed", "-");
            correct += span("typeMissed", want[j]);
            j += 1;
        } else {
            typed += span("typeBad", got[i]);
            i += 1;
        }
    }

    return `<code id="typeans">${typed}<br><span id="typearrow">&darr;</span><br>${correct}</code>`;
}
