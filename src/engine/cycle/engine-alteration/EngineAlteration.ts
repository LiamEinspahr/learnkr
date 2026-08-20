import type { ResolvedEngineSlot } from "../../structure/engine-resolved-slot/ResolvedEngineSlot";
import { defaultEngineAlterationDefinitions } from "../../structure/engine-alteration-definition/DefaultEngineAlterationDefinitions";
import type {
    EngineAlterationCondition,
    EngineAlterationDefinition,
    EngineAlterationOperation,
    EngineAlterationRule,
    EngineAlterationTarget,
} from "../../structure/engine-alteration-definition/EngineAlterationDefinition";

const HANGUL_BASE_CODE = 0xac00;
const HANGUL_LAST_CODE = 0xd7a3;
const HANGUL_MEDIAL_COUNT = 21;
const HANGUL_FINAL_COUNT = 28;
const HANGUL_FINALS = [
    "",
    "ㄱ",
    "ㄲ",
    "ㄳ",
    "ㄴ",
    "ㄵ",
    "ㄶ",
    "ㄷ",
    "ㄹ",
    "ㄺ",
    "ㄻ",
    "ㄼ",
    "ㄽ",
    "ㄾ",
    "ㄿ",
    "ㅀ",
    "ㅁ",
    "ㅂ",
    "ㅄ",
    "ㅅ",
    "ㅆ",
    "ㅇ",
    "ㅈ",
    "ㅊ",
    "ㅋ",
    "ㅌ",
    "ㅍ",
    "ㅎ",
];
const HANGUL_MEDIALS = [
    "ㅏ",
    "ㅐ",
    "ㅑ",
    "ㅒ",
    "ㅓ",
    "ㅔ",
    "ㅕ",
    "ㅖ",
    "ㅗ",
    "ㅘ",
    "ㅙ",
    "ㅚ",
    "ㅛ",
    "ㅜ",
    "ㅝ",
    "ㅞ",
    "ㅟ",
    "ㅠ",
    "ㅡ",
    "ㅢ",
    "ㅣ",
];
const FINAL_BY_JAMO: Record<string, number> = HANGUL_FINALS.reduce(
    (result, final, index) => {
        if (final !== "") {
            result[final] = index;
        }

        return result;
    },
    {} as Record<string, number>
);

type DecomposedSyllable = {
    initialIndex: number;
    medialIndex: number;
    finalIndex: number;
};

export class EngineAlteration {

    private id: string;
    private alterationDefinitions: EngineAlterationDefinition[];
    private notes: string;

    constructor(
        id: string,
        notes: string,
        alterationDefinitions: EngineAlterationDefinition[] = defaultEngineAlterationDefinitions
    ) {
        this.id = id;
        this.notes = notes;
        this.alterationDefinitions = alterationDefinitions;
    }

    public getId(): string {
        return this.id;
    }

    public setId(id: string): void {
        this.id = id;
    }

    public getAlterationDefinitions(): EngineAlterationDefinition[] {
        return this.alterationDefinitions;
    }

    public setAlterationDefinitions(alterationDefinitions: EngineAlterationDefinition[]): void {
        this.alterationDefinitions = alterationDefinitions;
    }

    public getNotes(): string {
        return this.notes;
    }

    public setNotes(notes: string): void {
        this.notes = notes;
    }

    public alterResolvedSlots(
        resolvedSlots: Record<string, ResolvedEngineSlot>
    ): Record<string, ResolvedEngineSlot> {
        const alteredResolvedSlots: Record<string, ResolvedEngineSlot> = { ...resolvedSlots };
        const orderedSlotIds = Object.keys(alteredResolvedSlots);

        for (const currentSlotId of orderedSlotIds) {
            this.alterResolvedSlot(currentSlotId, orderedSlotIds, alteredResolvedSlots);
        }

        return alteredResolvedSlots;
    }

    private alterResolvedSlot(
        currentSlotId: string,
        orderedSlotIds: string[],
        resolvedSlots: Record<string, ResolvedEngineSlot>
    ): void {
        const currentSlot = resolvedSlots[currentSlotId];

        if (!this.shouldAlterResolvedSlot(currentSlot)) {
            return;
        }

        const alterationDefinitionIds = currentSlot.slot.getAlterationDefinitionIds();

        for (const alterationDefinitionId of alterationDefinitionIds) {
            const alterationDefinition = this.findAlterationDefinition(alterationDefinitionId);

            if (alterationDefinition === null) {
                continue;
            }

            this.applyAlterationDefinition(
                alterationDefinition,
                currentSlotId,
                orderedSlotIds,
                resolvedSlots
            );
        }
    }

    private applyAlterationDefinition(
        alterationDefinition: EngineAlterationDefinition,
        currentSlotId: string,
        orderedSlotIds: string[],
        resolvedSlots: Record<string, ResolvedEngineSlot>
    ): void {
        const matchingRule = [...alterationDefinition.rules]
            .sort((firstRule, secondRule) => firstRule.priority - secondRule.priority)
            .find((rule) => this.doesRuleMatch(
                rule,
                currentSlotId,
                orderedSlotIds,
                resolvedSlots
            ));

        if (matchingRule === undefined) {
            return;
        }

        for (const operation of matchingRule.operations) {
            this.applyOperationToResolvedSlots(
                operation,
                alterationDefinition,
                currentSlotId,
                orderedSlotIds,
                resolvedSlots
            );
        }
    }

    private shouldAlterResolvedSlot(
        resolvedSlot: ResolvedEngineSlot
    ): boolean {
        return resolvedSlot.needsAlteration &&
            resolvedSlot.isIncluded &&
            resolvedSlot.morpheme !== null &&
            resolvedSlot.slot.getAlterationDefinitionIds().length > 0;
    }

    private findAlterationDefinition(
        alterationDefinitionId: string
    ): EngineAlterationDefinition | null {
        return this.alterationDefinitions.find((alterationDefinition) =>
            alterationDefinition.id === alterationDefinitionId
        ) ?? null;
    }

    private doesRuleMatch(
        rule: EngineAlterationRule,
        currentSlotId: string,
        orderedSlotIds: string[],
        resolvedSlots: Record<string, ResolvedEngineSlot>
    ): boolean {
        return rule.conditions.every((condition) =>
            this.doesConditionMatch(condition, currentSlotId, orderedSlotIds, resolvedSlots)
        );
    }

    private doesConditionMatch(
        condition: EngineAlterationCondition,
        currentSlotId: string,
        orderedSlotIds: string[],
        resolvedSlots: Record<string, ResolvedEngineSlot>
    ): boolean {
        const targetSlot = this.getTargetResolvedSlot(
            condition.target,
            currentSlotId,
            orderedSlotIds,
            resolvedSlots
        );

        if (targetSlot === null || targetSlot.morpheme === null) {
            return false;
        }

        const base = targetSlot.korean;
        const stem = this.removeEnding(base, "다");
        const finalBatchim = this.getFinalBatchim(stem);

        switch (condition.type) {
            case "categoryIs":
                return condition.values.includes(targetSlot.morpheme.getCategory());
            case "hasTag":
                return targetSlot.morpheme.getTags().includes(condition.value);
            case "lacksTag":
                return !targetSlot.morpheme.getTags().includes(condition.value);
            case "hasBatchim":
                return (finalBatchim !== null) === condition.value;
            case "finalBatchimIs":
                return finalBatchim !== null && condition.values.includes(finalBatchim);
            case "finalBatchimIsNot":
                return finalBatchim === null || !condition.values.includes(finalBatchim);
            case "baseEndsWith":
                return condition.values.some((ending) => base.endsWith(ending));
            case "stemEndsWith":
                return condition.values.some((ending) => stem.endsWith(ending));
        }
    }

    private applyOperationToResolvedSlots(
        operation: EngineAlterationOperation,
        alterationDefinition: EngineAlterationDefinition,
        currentSlotId: string,
        orderedSlotIds: string[],
        resolvedSlots: Record<string, ResolvedEngineSlot>
    ): void {
        if (
            operation.target !== "currentSlot" &&
            !alterationDefinition.canChangeHostWord
        ) {
            return;
        }

        const targetSlotId = this.getTargetResolvedSlotId(
            operation.target,
            currentSlotId,
            orderedSlotIds,
            resolvedSlots
        );

        if (targetSlotId === null) {
            return;
        }

        const targetSlot = resolvedSlots[targetSlotId];

        resolvedSlots[targetSlotId] = {
            ...targetSlot,
            korean: this.applyOperation(targetSlot.korean, operation),
        };
    }

    private applyOperation(
        value: string,
        operation: EngineAlterationOperation
    ): string {
        switch (operation.type) {
            case "set":
                return operation.value;
            case "removeEnding":
                return this.removeEnding(value, operation.value);
            case "replaceEnding":
                return value.endsWith(operation.from)
                    ? `${value.slice(0, -operation.from.length)}${operation.to}`
                    : value;
            case "append":
                return `${value}${operation.value}`;
            case "attachFinalConsonant":
                return this.attachFinalConsonant(value, operation.value);
            case "removeFinalBatchim":
                return this.removeFinalBatchim(value, operation.value);
            case "replaceFinalBatchim":
                return this.replaceFinalBatchim(value, operation.from, operation.to);
            case "applyAEO":
                return `${this.applyAEO(value)}${operation.suffix}`;
        }
    }

    private getTargetResolvedSlot(
        target: EngineAlterationTarget,
        currentSlotId: string,
        orderedSlotIds: string[],
        resolvedSlots: Record<string, ResolvedEngineSlot>
    ): ResolvedEngineSlot | null {
        const targetSlotId = this.getTargetResolvedSlotId(
            target,
            currentSlotId,
            orderedSlotIds,
            resolvedSlots
        );

        if (targetSlotId === null) {
            return null;
        }

        return resolvedSlots[targetSlotId] ?? null;
    }

    private getTargetResolvedSlotId(
        target: EngineAlterationTarget,
        currentSlotId: string,
        orderedSlotIds: string[],
        resolvedSlots: Record<string, ResolvedEngineSlot>
    ): string | null {
        if (target === "currentSlot") {
            return currentSlotId;
        }

        if (target === "linkedSlot") {
            return resolvedSlots[currentSlotId].slot.getLinkedSlotId();
        }

        const currentSlotIndex = orderedSlotIds.indexOf(currentSlotId);

        if (currentSlotIndex <= 0) {
            return null;
        }

        return orderedSlotIds[currentSlotIndex - 1];
    }

    private removeEnding(
        value: string,
        ending: string
    ): string {
        if (!value.endsWith(ending)) {
            return value;
        }

        return value.slice(0, -ending.length);
    }

    private applyAEO(
        stem: string
    ): string {
        if (stem.endsWith("하")) {
            return `${stem.slice(0, -1)}해`;
        }

        const lastSyllableIndex = this.getLastSyllableIndex(stem);

        if (lastSyllableIndex === -1) {
            return `${stem}어`;
        }

        const lastSyllable = stem[lastSyllableIndex];
        const decomposed = this.decomposeSyllable(lastSyllable);

        if (decomposed === null || decomposed.finalIndex !== 0) {
            return `${stem}${this.getAEOConnector(stem)}`;
        }

        const medial = HANGUL_MEDIALS[decomposed.medialIndex];
        const connector = this.getAEOConnector(stem);

        if (medial === "ㅏ" || medial === "ㅓ") {
            return stem;
        }

        if (medial === "ㅗ" && connector === "아") {
            return this.replaceLastSyllable(stem, {
                ...decomposed,
                medialIndex: HANGUL_MEDIALS.indexOf("ㅘ"),
            });
        }

        if (medial === "ㅜ" && connector === "어") {
            return this.replaceLastSyllable(stem, {
                ...decomposed,
                medialIndex: HANGUL_MEDIALS.indexOf("ㅝ"),
            });
        }

        if (medial === "ㅡ") {
            return this.replaceLastSyllable(stem, {
                ...decomposed,
                medialIndex: HANGUL_MEDIALS.indexOf(connector === "아" ? "ㅏ" : "ㅓ"),
            });
        }

        if (medial === "ㅣ" && connector === "어") {
            return this.replaceLastSyllable(stem, {
                ...decomposed,
                medialIndex: HANGUL_MEDIALS.indexOf("ㅕ"),
            });
        }

        return `${stem}${connector}`;
    }

    private getAEOConnector(
        stem: string
    ): "아" | "어" {
        const lastVowel = this.getLastVowel(stem);

        if (lastVowel === "ㅏ" || lastVowel === "ㅗ") {
            return "아";
        }

        return "어";
    }

    private getLastVowel(
        value: string
    ): string | null {
        for (let i = value.length - 1; i >= 0; i--) {
            const decomposed = this.decomposeSyllable(value[i]);

            if (decomposed !== null) {
                return HANGUL_MEDIALS[decomposed.medialIndex];
            }
        }

        return null;
    }

    private attachFinalConsonant(
        value: string,
        finalConsonant: string
    ): string {
        const finalIndex = FINAL_BY_JAMO[finalConsonant];

        if (finalIndex === undefined) {
            return value;
        }

        const lastSyllableIndex = this.getLastSyllableIndex(value);

        if (lastSyllableIndex === -1) {
            return value;
        }

        const decomposed = this.decomposeSyllable(value[lastSyllableIndex]);

        if (decomposed === null || decomposed.finalIndex !== 0) {
            return value;
        }

        return this.replaceLastSyllable(value, {
            ...decomposed,
            finalIndex,
        });
    }

    private removeFinalBatchim(
        value: string,
        finalConsonant?: string
    ): string {
        const lastSyllableIndex = this.getLastSyllableIndex(value);

        if (lastSyllableIndex === -1) {
            return value;
        }

        const decomposed = this.decomposeSyllable(value[lastSyllableIndex]);

        if (decomposed === null || decomposed.finalIndex === 0) {
            return value;
        }

        const currentFinalConsonant = HANGUL_FINALS[decomposed.finalIndex];

        if (finalConsonant !== undefined && currentFinalConsonant !== finalConsonant) {
            return value;
        }

        return this.replaceLastSyllable(value, {
            ...decomposed,
            finalIndex: 0,
        });
    }

    private replaceFinalBatchim(
        value: string,
        fromFinalConsonant: string,
        toFinalConsonant: string
    ): string {
        const lastSyllableIndex = this.getLastSyllableIndex(value);
        const toFinalIndex = FINAL_BY_JAMO[toFinalConsonant];

        if (lastSyllableIndex === -1 || toFinalIndex === undefined) {
            return value;
        }

        const decomposed = this.decomposeSyllable(value[lastSyllableIndex]);

        if (decomposed === null) {
            return value;
        }

        const currentFinalConsonant = HANGUL_FINALS[decomposed.finalIndex];

        if (currentFinalConsonant !== fromFinalConsonant) {
            return value;
        }

        return this.replaceLastSyllable(value, {
            ...decomposed,
            finalIndex: toFinalIndex,
        });
    }

    private getFinalBatchim(
        value: string
    ): string | null {
        const lastSyllableIndex = this.getLastSyllableIndex(value);

        if (lastSyllableIndex === -1) {
            return null;
        }

        const decomposed = this.decomposeSyllable(value[lastSyllableIndex]);

        if (decomposed === null || decomposed.finalIndex === 0) {
            return null;
        }

        return HANGUL_FINALS[decomposed.finalIndex];
    }

    private getLastSyllableIndex(
        value: string
    ): number {
        for (let i = value.length - 1; i >= 0; i--) {
            if (this.decomposeSyllable(value[i]) !== null) {
                return i;
            }
        }

        return -1;
    }

    private decomposeSyllable(
        syllable: string
    ): DecomposedSyllable | null {
        const syllableCode = syllable.charCodeAt(0);

        if (syllableCode < HANGUL_BASE_CODE || syllableCode > HANGUL_LAST_CODE) {
            return null;
        }

        const offset = syllableCode - HANGUL_BASE_CODE;
        const initialIndex = Math.floor(offset / (HANGUL_MEDIAL_COUNT * HANGUL_FINAL_COUNT));
        const medialIndex = Math.floor((offset % (HANGUL_MEDIAL_COUNT * HANGUL_FINAL_COUNT)) / HANGUL_FINAL_COUNT);
        const finalIndex = offset % HANGUL_FINAL_COUNT;

        return {
            initialIndex,
            medialIndex,
            finalIndex,
        };
    }

    private composeSyllable(
        decomposed: DecomposedSyllable
    ): string {
        return String.fromCharCode(
            HANGUL_BASE_CODE +
            (decomposed.initialIndex * HANGUL_MEDIAL_COUNT * HANGUL_FINAL_COUNT) +
            (decomposed.medialIndex * HANGUL_FINAL_COUNT) +
            decomposed.finalIndex
        );
    }

    private replaceLastSyllable(
        value: string,
        decomposed: DecomposedSyllable
    ): string {
        const lastSyllableIndex = this.getLastSyllableIndex(value);

        if (lastSyllableIndex === -1) {
            return value;
        }

        return `${value.slice(0, lastSyllableIndex)}${this.composeSyllable(decomposed)}${value.slice(lastSyllableIndex + 1)}`;
    }
}
