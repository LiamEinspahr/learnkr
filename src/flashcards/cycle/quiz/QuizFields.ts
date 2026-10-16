import type { FlashcardNotetype } from "../../structure/FlashcardNotetype";
import { stripHtml } from "../template/TemplateRenderer";
import { parseTemplate } from "../template/TemplateParser";
import type { TemplateNode } from "../template/TemplateParser";
import { parseBlanks, parseChoiceList } from "./QuizFormat";
import { QUIZ_KINDS } from "./QuizRendering";
import type { QuizKind } from "./QuizRendering";

/* What the note editor needs to know about quiz fields. Nothing on the notetype says "this field
is a choice list"; it is read from the templates, the way Anki reads cloze fields from
{{cloze:…}}, so a renamed or custom notetype keeps working as long as its templates do. */

export type QuizFieldRole =
    | { kind: "choices"; isSingleAnswer: boolean; label: "choice" | "statement" }
    | { kind: "blanks" }
    /* Explanations for the blanks of another field, by cloze number. */
    | { blanksFieldId: string | null; kind: "blank-notes" };

function collectQuizUses(nodes: TemplateNode[], found: Array<{ fieldName: string; kind: QuizKind }>): void {
    for (const node of nodes) {
        if (node.kind === "replacement") {
            for (const filter of node.filters) {
                const name = filter.split(" ")[0];

                if (QUIZ_KINDS.has(name)) {
                    found.push({ fieldName: node.fieldName, kind: name as QuizKind });
                }
            }
        } else if (node.kind === "conditional") {
            collectQuizUses(node.children, found);
        }
    }
}

function getQuizUses(notetype: FlashcardNotetype): Array<{ fieldName: string; kind: QuizKind }> {
    const found: Array<{ fieldName: string; kind: QuizKind }> = [];

    for (const template of notetype.templates) {
        collectQuizUses(parseTemplate(template.questionFormat), found);
        collectQuizUses(parseTemplate(template.answerFormat), found);
    }

    return found;
}

/* Field id → role. When templates disagree about a field, the first use wins. */
export function getQuizFieldRoles(notetype: FlashcardNotetype): Map<string, QuizFieldRole> {
    const roles = new Map<string, QuizFieldRole>();
    const idByName = new Map(notetype.fields.map((field) => [field.name, field.id]));
    const uses = getQuizUses(notetype);
    const blanksFieldId = idByName.get(uses.find((use) => use.kind === "blanks")?.fieldName ?? "") ?? null;

    for (const use of uses) {
        const fieldId = idByName.get(use.fieldName);

        if (!fieldId || roles.has(fieldId)) {
            continue;
        }

        if (use.kind === "blanks") {
            roles.set(fieldId, { kind: "blanks" });
        } else if (use.kind === "blank-notes") {
            roles.set(fieldId, { blanksFieldId, kind: "blank-notes" });
        } else {
            roles.set(fieldId, { isSingleAnswer: use.kind === "choice", kind: "choices", label: use.kind === "choice" ? "choice" : "statement" });
        }
    }

    return roles;
}

/* Quiz cards are left out of Anki exports, like engine cards: Anki has no {{choice:…}} filter and
would show the raw list, answers marked, on the front. Type-in cards are plain Anki and do export. */
export function usesQuizFilters(notetype: FlashcardNotetype): boolean {
    return getQuizUses(notetype).length > 0;
}

/* Problems that would make a quiz card unanswerable, worded for the note editor. */
export function validateQuizValues(notetype: FlashcardNotetype, values: Record<string, string>): string[] {
    const problems: string[] = [];

    for (const [fieldId, role] of getQuizFieldRoles(notetype)) {
        const name = notetype.fields.find((field) => field.id === fieldId)?.name ?? fieldId;
        const value = values[fieldId] ?? "";

        if (role.kind === "choices") {
            const items = parseChoiceList(value);
            const marked = items.filter((item) => item.isMarked).length;

            if (items.length < 2) {
                problems.push(`${name} needs at least two ${role.label}s.`);
            } else if (role.isSingleAnswer && marked !== 1) {
                problems.push(marked === 0 ? `Tick the correct choice in ${name}.` : `Multiple choice has one correct answer; ${marked} are ticked in ${name}.`);
            }

            if (items.some((item) => stripHtml(item.text).trim() === "" && !/<img|\[sound:/i.test(item.text))) {
                problems.push(`Every ${role.label} in ${name} needs text (an explanation alone is not a ${role.label}).`);
            }
        } else if (role.kind === "blanks") {
            const blanks = parseBlanks(value);

            if (blanks.length === 0) {
                problems.push(`${name} has no blanks. Select a word and press Ctrl+Shift+C.`);
            } else if (blanks.some((blank) => stripHtml(blank.answer).trim() === "")) {
                problems.push(`A blank in ${name} is empty.`);
            }
        }
    }

    return problems;
}

/* Example content for the template preview of a notetype with no notes. */
export function buildExampleQuizValue(role: QuizFieldRole, fieldName: string): string {
    if (role.kind === "choices") {
        return role.isSingleAnswer
            ? `[x] (${fieldName}: correct) || Why it is right\n[ ] (${fieldName}: wrong) || Why it is wrong`
            : `[x] (${fieldName}: applies) || Why it applies\n[ ] (${fieldName}: does not) || Why it does not`;
    }

    if (role.kind === "blanks") {
        return `(${fieldName}) with {{c1::one}} and {{c2::two}} blanks`;
    }

    return `c1 || (${fieldName} for blank 1)`;
}
