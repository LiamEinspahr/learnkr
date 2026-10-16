/* Pure helpers for the Engine page's editors: converting between engine objects and form state,
normalizing rule parts, and the checks the pattern editor shows. No React here. */

import type { EngineAlterationCondition, EngineAlterationOperation, EngineAlterationRule } from "../../engine/structure/engine-alteration-definition/EngineAlterationDefinition";
import type { EngineOutputSlotDetail } from "../../engine/structure/engine-output/EngineOutputSlotDetail";
import type { EngineVariantOptions } from "../../engine/structure/engine-variant/EngineVariant";
import type { EngineHideMode } from "../../engine/structure/engine-variation-control/EngineVariationControl";
import { EngineSlot } from "../../engine/structure/engine-slot/EngineSlot";
import type { EngineSlotFields, EngineSlotInput } from "../../engine/structure/engine-slot/EngineSlotFields";
import { getPredicateStem, getStemBatchim } from "../../engine/hangul/Hangul";
import type { AlterationConditionType, AlterationOperationType, ConfigListMap, HiddenSide, PatternFormState, PersistenceStatus, SlotFormState } from "./engineEditorTypes";

/* Undefined rather than an empty map when no axis is set, so an unconditional definition stays
unconditional instead of claiming a group it does not constrain. Groups cleared in the form are
dropped; groups the vocabulary does not list are kept, because a form that rebuilt this map from
the axes it happened to know about is exactly what silently erased the others. */
export function pruneDefinitionVariants(variants: Record<string, string>): Record<string, string> | undefined {
    const claimed = Object.entries(variants).filter(([, value]) => value !== "");

    return claimed.length === 0 ? undefined : Object.fromEntries(claimed);
}

/* The same rule for a profile, whose axes hold several values each. */
export function pruneProfileVariants(variants: EngineVariantOptions): EngineVariantOptions {
    return Object.fromEntries(
        Object.entries(variants).filter(([, values]) => values.length > 0)
    );
}

/* Every axis to show a control for: the configured vocabulary first, then any group this record
already claims that the vocabulary has since dropped, so it stays visible and editable rather
than invisibly riding along. */
export function getEditableVariantGroups(
    variantGroups: EngineVariantOptions,
    claimedGroups: string[]
): string[] {
    const configuredGroups = Object.keys(variantGroups);

    return [
        ...configuredGroups,
        ...claimedGroups.filter((group) => !configuredGroups.includes(group)),
    ];
}

export function describeVariantOptions(variants: EngineVariantOptions): string {
    const described = Object.entries(variants)
        .filter(([, values]) => values.length > 0)
        .map(([group, values]) => `${group}: ${values.join("/")}`);

    return described.length === 0 ? "" : ` · ${described.join(" · ")}`;
}

/* Decided once per generation and stored on the output, so a random side does not reshuffle
every time the practice panel re-renders. Kept at module scope because it is only ever called
from the generate handler, never during render. */
export function resolveHiddenSide(hideMode: EngineHideMode): HiddenSide {
    if (hideMode === "hideKorean") return "korean";
    if (hideMode === "hideEnglish") return "english";
    if (hideMode === "hideRandom") return Math.random() < 0.5 ? "korean" : "english";

    return null;
}

export function splitCsv(value: string) {
    return value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
}

export function uniqueSorted(values: string[]) {
    return [...new Set(values.map((value) => value.trim()).filter(Boolean))].sort();
}

export function parseOptionalNumber(value: string): number | null {
    const trimmedValue = value.trim();

    if (trimmedValue === "") {
        return null;
    }

    const numericValue = Number(trimmedValue);

    return Number.isFinite(numericValue) ? numericValue : null;
}

export function configValues(configLists: ConfigListMap, listName: string, currentValue?: string) {
    return uniqueSorted([
        ...(configLists[listName] ?? []),
        ...(currentValue ? [currentValue] : []),
    ]);
}

/* Number system and numeric value only describe a counted word, so they are shown for the
categories that use them plus any record already holding a value. That second half keeps one
guarantee: if the field is not on screen, it is not set, so nothing can filter invisibly. */
export function shouldShowNumericFields(
    configLists: ConfigListMap,
    category: string,
    hasExistingValue: boolean
): boolean {
    return hasExistingValue || (configLists.numericCategories ?? []).includes(category);
}

export function createSlotForm(index: number): SlotFormState {
    return {
        formId: `slot-${Date.now()}-${index}`,
        id: "",
        kind: "morpheme",
        literalKorean: "",
        literalEnglish: "",
        category: "",
        role: "",
        isRequired: true,
        allowedMorphemeIds: [],
        allowedTags: [],
        blockedTags: [],
        chanceToInclude: "1",
        linkedSlotId: "",
        requiresSlotId: "",
        excludedBySlotId: "",
        differentFromSlotId: "",
        fallbackMorphemeId: "",
        alterationDefinitionIds: [],
        requiredNumberSystem: "",
        minNumericValue: "",
        maxNumericValue: "",
        notes: "",
        learnerNote: "",
        learnerNotesByMorphemeId: {},
    };
}

/* Form state is the one slot shape that genuinely differs, because every input hands back a
string. These two functions are the whole boundary: saved slots and template slots are the same
field bag now, so both directions convert once rather than once per source. */
function slotFieldsToForm(fields: EngineSlotInput, formId: string): SlotFormState {
    return {
        formId,
        id: fields.id,
        kind: fields.kind ?? "morpheme",
        literalKorean: fields.literalKorean ?? "",
        literalEnglish: fields.literalEnglish ?? "",
        category: fields.category ?? "",
        role: fields.role ?? "",
        isRequired: fields.isRequired ?? true,
        allowedMorphemeIds: fields.allowedMorphemeIds ?? [],
        allowedTags: fields.allowedTags ?? [],
        blockedTags: fields.blockedTags ?? [],
        chanceToInclude: String(fields.chanceToInclude ?? 1),
        linkedSlotId: fields.linkedSlotId ?? "",
        requiresSlotId: fields.requiresSlotId ?? "",
        excludedBySlotId: fields.excludedBySlotId ?? "",
        differentFromSlotId: fields.differentFromSlotId ?? "",
        fallbackMorphemeId: fields.fallbackMorphemeId ?? "",
        alterationDefinitionIds: fields.alterationDefinitionIds ?? [],
        requiredNumberSystem: fields.requiredNumberSystem ?? "",
        minNumericValue: fields.minNumericValue == null ? "" : String(fields.minNumericValue),
        maxNumericValue: fields.maxNumericValue == null ? "" : String(fields.maxNumericValue),
        notes: fields.notes ?? "",
        learnerNote: fields.learnerNote ?? "",
        learnerNotesByMorphemeId: { ...(fields.learnerNotesByMorphemeId ?? {}) },
    };
}

export function slotToForm(slot: EngineSlot, index: number): SlotFormState {
    return slotFieldsToForm(slot.toFields(), `${slot.getId()}-${index}`);
}

export function slotFromForm(slot: SlotFormState) {
    return new EngineSlot(patternTemplateSlotFromForm(slot));
}

export function patternTemplateSlotToForm(slot: EngineSlotInput, index: number): SlotFormState {
    return slotFieldsToForm(slot, `${slot.id || "template-slot"}-${Date.now()}-${index}`);
}

export function patternTemplateSlotFromForm(slot: SlotFormState): EngineSlotFields {
    return {
        id: slot.id.trim(),
        kind: slot.kind,
        literalKorean: slot.literalKorean,
        literalEnglish: slot.literalEnglish,
        category: slot.category.trim(),
        role: slot.role.trim(),
        isRequired: slot.isRequired,
        allowedMorphemeIds: slot.allowedMorphemeIds,
        allowedTags: slot.allowedTags,
        blockedTags: slot.blockedTags,
        chanceToInclude: Number(slot.chanceToInclude) || 1,
        linkedSlotId: slot.linkedSlotId.trim() || null,
        requiresSlotId: slot.requiresSlotId.trim() || null,
        excludedBySlotId: slot.excludedBySlotId.trim() || null,
        differentFromSlotId: slot.differentFromSlotId.trim() || null,
        fallbackMorphemeId: slot.fallbackMorphemeId.trim() || null,
        alterationDefinitionIds: slot.alterationDefinitionIds,
        requiredNumberSystem: slot.requiredNumberSystem || null,
        minNumericValue: parseOptionalNumber(slot.minNumericValue),
        maxNumericValue: parseOptionalNumber(slot.maxNumericValue),
        notes: slot.notes.trim(),
        learnerNote: slot.learnerNote.trim(),
        learnerNotesByMorphemeId: slot.learnerNotesByMorphemeId,
    };
}

export function getAlterationConditionTypes(rules: EngineAlterationRule[]) {
    return uniqueSorted(rules.flatMap((rule) =>
        rule.conditions.map((condition) => condition.type)
    ));
}

export function getAlterationOperationTypes(rules: EngineAlterationRule[]) {
    return uniqueSorted(rules.flatMap((rule) =>
        rule.operations.map((operation) => operation.type)
    ));
}

export function getAlterationDefaultTarget(rules: EngineAlterationRule[]) {
    const firstOperationTarget = rules
        .flatMap((rule) => rule.operations)
        .find((operation) => operation.target !== undefined)?.target;

    if (firstOperationTarget !== undefined) {
        return firstOperationTarget;
    }

    return rules
        .flatMap((rule) => rule.conditions)
        .find((condition) => condition.target !== undefined)?.target ?? "currentSlot";
}

export function cloneAlterationRules(rules: EngineAlterationRule[]) {
    return structuredClone(rules);
}

/* Templates hand their arrays and objects out by reference, and so do the engine classes. A
template loaded into a form therefore used to share structure with the stored template, so
editing the form could reach back and rewrite the template it came from — and saving two
templates from one form left both pointing at the same arrays.

Every crossing of the template boundary goes through here, in both directions. Only plain data
is ever passed: field bags, rule objects and string lists, never a class instance. */
export function deepCopy<T>(value: T): T {
    return structuredClone(value);
}

export function createRule(index: number): EngineAlterationRule {
    return {
        id: `rule-${index + 1}`,
        priority: index + 1,
        conditions: [],
        operations: [],
        notes: "",
    };
}

/* Reads a morpheme the way the alteration rules read it, so the editor shows the conclusion the
engine will actually reach rather than asking anyone to assert it. A predicate is measured by
its stem, which is why 먹다 has a batchim even though the word ends in a vowel. */
export function describeBatchim(korean: string): string {
    const trimmedKorean = korean.trim();

    if (trimmedKorean === "") {
        return "Enter Korean to see this.";
    }

    const stem = getPredicateStem(trimmedKorean);
    const batchim = getStemBatchim(trimmedKorean);
    const stemNote = stem === trimmedKorean ? "" : ` (stem ${stem})`;

    if (batchim === null) {
        return `None — ends on a vowel${stemNote}`;
    }

    return `${batchim}${stemNote}`;
}

export function createCondition(): EngineAlterationCondition {
    return {
        target: "currentSlot",
        type: "hasBatchim",
        value: true,
    };
}

export function createOperation(): EngineAlterationOperation {
    return {
        target: "currentSlot",
        type: "append",
        value: "",
    };
}

export function normalizeCondition(condition: EngineAlterationCondition, type: AlterationConditionType): EngineAlterationCondition {
    const target = condition.target;

    switch (type) {
        case "categoryIs":
            return { target, type, values: "values" in condition ? condition.values : [] };
        case "hasTag":
        case "lacksTag":
            return { target, type, value: "value" in condition && typeof condition.value === "string" ? condition.value : "" };
        case "hasBatchim":
            return { target, type, value: "value" in condition && typeof condition.value === "boolean" ? condition.value : true };
        case "finalBatchimIs":
        case "finalBatchimIsNot":
        case "baseEndsWith":
        case "stemEndsWith":
            return { target, type, values: "values" in condition ? condition.values : [] };
    }
}

export function normalizeOperation(operation: EngineAlterationOperation, type: AlterationOperationType): EngineAlterationOperation {
    const target = operation.target;

    switch (type) {
        case "set":
        case "removeEnding":
        case "append":
        case "attachFinalConsonant":
            return { target, type, value: "value" in operation ? operation.value ?? "" : "" };
        case "replaceEnding":
        case "replaceFinalBatchim":
            return {
                target,
                type,
                from: "from" in operation ? operation.from : "",
                to: "to" in operation ? operation.to : "",
            };
        case "removeFinalBatchim":
            return { target, type, value: "value" in operation ? operation.value : "" };
        case "applyAEO":
            return { target, type, suffix: "suffix" in operation ? operation.suffix : "" };
    }
}

/* The note is written about a dictionary word, but the sentence shows an altered one, so 있다's
note appears beside 있어요. Leading with the surface form is what lets the reader find it by eye;
the dictionary form follows in brackets when alteration changed it, which is also the only place
the two are shown together. */
export function describeSlotNoteValue(detail: EngineOutputSlotDetail): string {
    const surfaceKorean = detail.korean.trim();
    const dictionaryKorean = detail.baseKorean?.trim() ?? "";

    if (surfaceKorean === "") {
        return dictionaryKorean === "" ? detail.slotId : dictionaryKorean;
    }

    if (dictionaryKorean === "" || dictionaryKorean === surfaceKorean) {
        return surfaceKorean;
    }

    return `${surfaceKorean} (${dictionaryKorean})`;
}

/* Where an included slot's text came from. A literal wrote its own; a morpheme slot names the
word it drew, and shows the dictionary form beside the final one whenever an alteration rewrote
it, which is the only place that rewrite is visible. */
export function describeSlotSource(detail: EngineOutputSlotDetail): string {
    if (detail.morphemeId === null) {
        return "literal text from the pattern";
    }

    if (detail.baseKorean !== null && detail.baseKorean !== detail.korean) {
        return `${detail.morphemeId} · ${detail.baseKorean} → ${detail.korean}`;
    }

    return detail.morphemeId;
}

export function getPersistenceLabel(status: PersistenceStatus) {
    switch (status) {
        case "loading":
            return "Loading";
        case "ready":
            return "Ready";
        case "saving":
            return "Saving";
        case "saved":
            return "Saved";
        case "error":
            return "Error";
    }
}

/* Both templates are read together, since a slot may appear on only one side — a literal
carrying English glue never shows up in the Korean. */
function getTemplatePlaceholderIds(form: {
    koreanTemplate: string;
    englishTemplate: string;
    englishTemplatesByVariant?: Record<string, string>;
}): string[] {
    /* The per-tense English counts too. Reading only the two main templates reported slots as
    unreferenced while they were being used by the past-tense line right below. */
    const allTemplates = [
        form.koreanTemplate,
        form.englishTemplate,
        ...Object.values(form.englishTemplatesByVariant ?? {}),
    ].join(" ");

    const placeholderIds = [...allTemplates.matchAll(/\{([^}]+)\}/g)]
        .map((match) => match[1].trim())
        .filter((placeholderId) => placeholderId !== "");

    return uniqueSorted(placeholderIds);
}

export function getMissingSlotIds(form: PatternFormState): string[] {
    const declaredSlotIds = form.slots.map((slot) => slot.id.trim());

    return getTemplatePlaceholderIds(form).filter((placeholderId) =>
        !declaredSlotIds.includes(placeholderId)
    );
}

/* The other direction, which is how a mistyped placeholder becomes visible: a slot nobody
references contributes nothing, and so does {countedNounn}. Both used to render as an empty
string indistinguishable from a slot that was deliberately dropped. */
export function getUnreferencedSlotIds(form: PatternFormState): string[] {
    const placeholderIds = getTemplatePlaceholderIds(form);

    return form.slots
        .map((slot) => slot.id.trim())
        .filter((slotId) => slotId !== "" && !placeholderIds.includes(slotId));
}

type SlotOrderProblem = {
    slotId: string;
    field: string;
    referencedSlotId: string;
    reason: "later" | "missing";
};

/* Every slot dependency has to point upward, because the fold hands a slot only what the slots
above it resolved to. A reference pointing down reads nothing, fails closed, and takes its slot
out of every sentence — with no error anywhere, which is the same silent emptiness a mistyped
placeholder used to cause.

Reordering is what makes this worth checking: the three dropdowns only ever offer legal targets,
so before slots could move, a bad reference was unreachable. Linked Slot is included even though
its dropdown was always unrestricted — it reads resolvedSlotMorphemeIds, so it has the same
upward-only requirement and has been able to point down all along. */
export function getSlotOrderProblems(slots: SlotFormState[]): SlotOrderProblem[] {
    const positionBySlotId = new Map<string, number>();

    slots.forEach((slot, index) => {
        const slotId = slot.id.trim();

        if (slotId !== "" && !positionBySlotId.has(slotId)) {
            positionBySlotId.set(slotId, index);
        }
    });

    return slots.flatMap((slot, index) => {
        const slotId = slot.id.trim() || `Slot ${index + 1}`;

        return [
            { field: "Requires Slot", referencedSlotId: slot.requiresSlotId.trim() },
            { field: "Excluded By Slot", referencedSlotId: slot.excludedBySlotId.trim() },
            { field: "Different From Slot", referencedSlotId: slot.differentFromSlotId.trim() },
            { field: "Linked Slot", referencedSlotId: slot.linkedSlotId.trim() },
        ]
            .filter((reference) => reference.referencedSlotId !== "")
            .flatMap((reference): SlotOrderProblem[] => {
                const referencedPosition = positionBySlotId.get(reference.referencedSlotId);

                if (referencedPosition === undefined) {
                    return [{ slotId, ...reference, reason: "missing" }];
                }

                if (referencedPosition >= index) {
                    return [{ slotId, ...reference, reason: "later" }];
                }

                return [];
            });
    });
}

export function withCurrentValue(options: string[], currentValue: string): string[] {
    const trimmedValue = currentValue.trim();

    return trimmedValue === "" || options.includes(trimmedValue)
        ? options
        : [...options, trimmedValue];
}
