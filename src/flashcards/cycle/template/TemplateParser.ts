/* Anki template syntax, parsed into a tree: {{Field}}, {{filter:Field}}, {{#Field}}…{{/Field}}
and {{^Field}}…{{/Field}}. Card generation reads this tree now; the renderer on the review screen
will read the same tree, so "does this card have content?" and "what does this card show?" can
never disagree about what a template means. */

export type TemplateNode =
    | { kind: "text"; text: string }
    | { kind: "replacement"; fieldName: string; filters: string[] }
    | { kind: "conditional"; fieldName: string; isNegated: boolean; children: TemplateNode[] };

/* Names that render something other than a note field. They never count as "content" when
deciding whether a card would be empty. */
export const SPECIAL_FIELD_NAMES = new Set([
    "FrontSide", "Tags", "Type", "Deck", "Subdeck", "Card", "CardFlag", "CardID",
]);

type Token =
    | { kind: "text"; text: string }
    | { kind: "replacement"; fieldName: string; filters: string[] }
    | { kind: "open"; fieldName: string; isNegated: boolean }
    | { kind: "close"; fieldName: string };

function tokenize(source: string): Token[] {
    const tokens: Token[] = [];
    const pattern = /\{\{([\s\S]*?)\}\}/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(source)) !== null) {
        if (match.index > lastIndex) {
            tokens.push({ kind: "text", text: source.slice(lastIndex, match.index) });
        }

        lastIndex = pattern.lastIndex;
        const inner = match[1].trim();

        if (inner.startsWith("!")) {
            continue;
        }

        if (inner.startsWith("#") || inner.startsWith("^")) {
            tokens.push({ kind: "open", fieldName: inner.slice(1).trim(), isNegated: inner.startsWith("^") });
            continue;
        }

        if (inner.startsWith("/")) {
            tokens.push({ kind: "close", fieldName: inner.slice(1).trim() });
            continue;
        }

        /* Filters are written outermost-first ({{text:cloze:Field}}) but applied innermost-first,
        so they are stored in application order. */
        const parts = inner.split(":");
        const fieldName = (parts.pop() ?? "").trim();

        tokens.push({ kind: "replacement", fieldName, filters: parts.map((part) => part.trim()).reverse() });
    }

    if (lastIndex < source.length) {
        tokens.push({ kind: "text", text: source.slice(lastIndex) });
    }

    return tokens;
}

/* An unmatched closing tag is kept as literal text rather than thrown on: Anki renders broken
templates as best it can, and so does this. */
export function parseTemplate(source: string): TemplateNode[] {
    const root: TemplateNode[] = [];
    const stack: Array<{ children: TemplateNode[]; fieldName: string | null }> = [{ children: root, fieldName: null }];

    for (const token of tokenize(source)) {
        const top = stack[stack.length - 1];

        if (token.kind === "text" || token.kind === "replacement") {
            top.children.push(token);
            continue;
        }

        if (token.kind === "open") {
            const node: TemplateNode = { kind: "conditional", fieldName: token.fieldName, isNegated: token.isNegated, children: [] };

            top.children.push(node);
            stack.push({ children: node.children, fieldName: token.fieldName });
            continue;
        }

        if (stack.length > 1 && top.fieldName === token.fieldName) {
            stack.pop();
            continue;
        }

        top.children.push({ kind: "text", text: `{{/${token.fieldName}}}` });
    }

    return root;
}

/* A field holding only whitespace or empty markup (<br>, <div></div>) counts as empty — that is
what an "empty" field looks like after a rich-text editor has touched it. */
export function isFieldEmpty(value: string | undefined): boolean {
    if (value === undefined) {
        return true;
    }

    const withoutMarkup = value.replace(/<\/?(br|div|p|span)[^>]*>/gi, "").replace(/&nbsp;/g, " ");

    return withoutMarkup.trim() === "";
}

/* Modern Anki's card-generation rule: a card exists when its question would show at least one
non-empty field, honouring conditionals. fieldsByName maps display name to value. */
export function doesQuestionHaveContent(
    questionFormat: string,
    fieldsByName: Record<string, string>
): boolean {
    const walk = (nodes: TemplateNode[]): boolean => {
        for (const node of nodes) {
            if (node.kind === "replacement") {
                if (SPECIAL_FIELD_NAMES.has(node.fieldName)) {
                    continue;
                }

                if (!isFieldEmpty(fieldsByName[node.fieldName])) {
                    return true;
                }

                continue;
            }

            if (node.kind === "conditional") {
                const isEmpty = isFieldEmpty(fieldsByName[node.fieldName]);

                if (isEmpty === node.isNegated && walk(node.children)) {
                    return true;
                }
            }
        }

        return false;
    };

    return walk(parseTemplate(questionFormat));
}

/* Field names a template sends through the cloze filter. */
export function getClozeFieldNames(questionFormat: string): string[] {
    const names = new Set<string>();
    const walk = (nodes: TemplateNode[]): void => {
        for (const node of nodes) {
            if (node.kind === "replacement" && node.filters.includes("cloze")) {
                names.add(node.fieldName);
            }

            if (node.kind === "conditional") {
                walk(node.children);
            }
        }
    };

    walk(parseTemplate(questionFormat));

    return [...names];
}

/* The cloze numbers used in a field: "{{c1::a}} {{c3::b}}" gives [1, 3]. */
export function getClozeNumbers(text: string): number[] {
    const numbers = new Set<number>();

    for (const match of text.matchAll(/\{\{c(\d+)::/g)) {
        numbers.add(Number(match[1]));
    }

    return [...numbers].sort((a, b) => a - b);
}
