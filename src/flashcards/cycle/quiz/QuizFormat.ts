import { stripHtml } from "../template/TemplateRenderer";

/* How quiz content is stored inside ordinary note fields. Fields stay HTML strings, like every
other field, so search, media checks and the sort column keep working on them unchanged.

A choice list (multiple choice, select-all) is one item per line:

    [x] 가요 || Present tense, polite.
    [ ] 갔어요 || Past tense — the sentence is about now.

"[x]" marks a correct choice (or a statement that applies), "[ ]" one that is not; the
explanation after "||" is optional. Lines are separated by real newlines, which rich-text HTML
never needs (the editor turns newlines inside a cell into spaces), so a cell can hold any inline
HTML — bold, pictures, [sound:…] — including <br> in a multi-line explanation. A "|" inside a
cell is stored as &#124;, which displays the same.

A fill-in-the-blanks text uses cloze syntax, {{c1::answer::hint}}, but every deletion becomes its
own box on one card. Per-blank explanations live in a second field, one line per cloze number:

    c1 || 이에요 follows a consonant.
    c2 || … */

export type ChoiceItem = {
    explanation: string;
    /* A correct choice, or a statement that applies. */
    isMarked: boolean;
    text: string;
};

export type Blank = {
    /* The deletion's text, HTML included. */
    answer: string;
    clozeNumber: number;
    hint: string | null;
    /* Position among the text's blanks, from 0; each occurrence is its own box. */
    index: number;
};

const SEPARATOR = " || ";
const MARKED_PATTERN = /^\s*(?:\[\s*[xX*✓]\s*\]|\*)\s?/;
const UNMARKED_PATTERN = /^\s*(?:\[\s*\]|-(?=\s))\s?/;

function toCell(html: string): string {
    return html.replace(/\r?\n/g, " ").replace(/\|/g, "&#124;").trim();
}

export function parseChoiceList(value: string): ChoiceItem[] {
    const items: ChoiceItem[] = [];

    for (const line of value.split(/\r?\n/)) {
        if (line.trim() === "") {
            continue;
        }

        const marked = line.match(MARKED_PATTERN);
        const unmarked = marked ? null : line.match(UNMARKED_PATTERN);
        const body = line.slice((marked ?? unmarked)?.[0].length ?? 0);
        const separatorAt = body.indexOf("||");
        const text = (separatorAt >= 0 ? body.slice(0, separatorAt) : body).trim();
        const explanation = separatorAt >= 0 ? body.slice(separatorAt + 2).trim() : "";

        items.push({ explanation, isMarked: marked !== null, text });
    }

    return items;
}

/* Items with neither text nor explanation are dropped, so an empty row left in the editor does
not become an empty choice. */
export function serializeChoiceList(items: ChoiceItem[]): string {
    return items
        .filter((item) => stripHtml(item.text).trim() !== "" || /<img|\[sound:/i.test(item.text) || stripHtml(item.explanation).trim() !== "")
        .map((item) => {
            const explanation = toCell(item.explanation);

            return `${item.isMarked ? "[x]" : "[ ]"} ${toCell(item.text)}${explanation ? `${SEPARATOR}${explanation}` : ""}`;
        })
        .join("\n");
}

const BLANK_PATTERN = /\{\{c(\d+)::([\s\S]*?)\}\}/g;

/* Deletions are not nested here: a blank is a box to type into, and a box inside a box has no
meaning. The hint is whatever follows the last "::". */
export function parseBlanks(text: string): Blank[] {
    const blanks: Blank[] = [];

    for (const match of text.matchAll(BLANK_PATTERN)) {
        const inner = match[2];
        const hintAt = inner.lastIndexOf("::");

        blanks.push({
            answer: hintAt >= 0 ? inner.slice(0, hintAt) : inner,
            clozeNumber: Number(match[1]),
            hint: hintAt >= 0 ? inner.slice(hintAt + 2) : null,
            index: blanks.length,
        });
    }

    return blanks;
}

/* Calls render for each blank, in order, and splices its output in place of the deletion. */
export function replaceBlanks(text: string, render: (blank: Blank) => string): string {
    const blanks = parseBlanks(text);
    let index = 0;

    return text.replace(BLANK_PATTERN, () => render(blanks[index++]));
}

export function parseBlankNotes(value: string): Map<number, string> {
    const notes = new Map<number, string>();

    for (const line of value.split(/\r?\n/)) {
        const match = line.match(/^\s*c?(\d+)\s*(?:\|\||:)\s*([\s\S]*)$/i);

        if (match && match[2].trim() !== "") {
            notes.set(Number(match[1]), match[2].trim());
        }
    }

    return notes;
}

export function serializeBlankNotes(notes: Map<number, string>): string {
    return [...notes.entries()]
        .filter(([, note]) => stripHtml(note).trim() !== "" || /<img|\[sound:/i.test(note))
        .sort(([a], [b]) => a - b)
        .map(([clozeNumber, note]) => `c${clozeNumber}${SEPARATOR}${toCell(note)}`)
        .join("\n");
}

/* What a typed blank is compared with: the visible text, ignoring case, spacing and how the
Hangul was composed. */
export function normalizeTypedAnswer(text: string): string {
    return stripHtml(text).normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
}
