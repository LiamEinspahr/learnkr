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

        /* Writing into a dropped slot would put text back into the rendered sentence through a
        slot that is supposed to contribute nothing. */
        if (targetSlot === undefined || !targetSlot.isIncluded) {
            return;
        }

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

        /* Walks back to the nearest slot holding an actual word. A particle needs the word
        standing in front of it, which is not necessarily its neighbour in the pattern: slots
        dropped from this generation are skipped, since reading one would pick a batchim off
        an empty string, and so are literals, which carry fixed text rather than a morpheme
        for a rule to inspect. */
        for (let index = currentSlotIndex - 1; index >= 0; index--) {
            const candidateSlotId = orderedSlotIds[index];
            const candidateSlot = resolvedSlots[candidateSlotId];

            if (candidateSlot?.isIncluded === true && candidateSlot.morpheme !== null) {
                return candidateSlotId;
            }
        }

        return null;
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
        /*
        * 하 + 여 -> 해
        *
        * This is handled specially because modern Korean contracts
        * 하여 -> 해.
        */
        if (stem.endsWith("하")) {
            return `${stem.slice(0, -1)}해`;
        }

        const lastSyllableIndex = this.getLastSyllableIndex(stem);

        if (lastSyllableIndex === -1) {
            return `${stem}어`;
        }

        const lastSyllable = stem[lastSyllableIndex];
        const decomposed = this.decomposeSyllable(lastSyllable);

        if (decomposed === null) {
            return `${stem}어`;
        }

        const medial = HANGUL_MEDIALS[decomposed.medialIndex];

        /*
        * If the stem ends in batchim, no vowel contraction can happen
        * on the final syllable.
        *
        * 먹 -> 먹어
        * 잡 -> 잡아
        */
        if (decomposed.finalIndex !== 0) {
            const connector = this.getAEOConnector(stem);
            return `${stem}${connector}`;
        }

        /*
        * ㅡ is special because the preceding vowel determines
        * whether it becomes ㅏ or ㅓ.
        *
        * 아프 -> 아파
        * 바쁘 -> 바빠
        * 쓰 -> 써
        * 크 -> 커
        */
        if (medial === "ㅡ") {
            return this.applyEuContraction(
                stem,
                lastSyllableIndex,
                decomposed
            );
        }

        const connector = this.getAEOConnector(stem);

        /*
        * ㅏ + 아 -> ㅏ
        * 가 + 아 -> 가
        *
        * ㅓ + 어 -> ㅓ
        * 서 + 어 -> 서
        */
        if (
            (medial === "ㅏ" && connector === "아") ||
            (medial === "ㅓ" && connector === "어")
        ) {
            return stem;
        }

        /*
        * ㅐ + 어 -> ㅐ
        * 보내 + 어 -> 보내
        *
        * ㅔ + 어 -> ㅔ
        * 세 + 어 -> 세
        */
        if (
            (medial === "ㅐ" || medial === "ㅔ") &&
            connector === "어"
        ) {
            return stem;
        }

        /*
        * ㅗ + 아 -> ㅘ
        * 오 + 아 -> 와
        */
        if (medial === "ㅗ" && connector === "아") {
            return this.replaceLastSyllable(stem, {
                ...decomposed,
                medialIndex: HANGUL_MEDIALS.indexOf("ㅘ"),
            });
        }

        /*
        * ㅜ + 어 -> ㅝ
        * 주 + 어 -> 줘
        * 배우 + 어 -> 배워
        */
        if (medial === "ㅜ" && connector === "어") {
            return this.replaceLastSyllable(stem, {
                ...decomposed,
                medialIndex: HANGUL_MEDIALS.indexOf("ㅝ"),
            });
        }

        /*
        * ㅣ + 어 -> ㅕ
        * 마시 + 어 -> 마셔
        */
        if (medial === "ㅣ" && connector === "어") {
            return this.replaceLastSyllable(stem, {
                ...decomposed,
                medialIndex: HANGUL_MEDIALS.indexOf("ㅕ"),
            });
        }

        /*
        * ㅚ + 어 -> ㅙ
        * 되 + 어 -> 돼
        *
        * This uses the common contracted modern form.
        */
        if (medial === "ㅚ" && connector === "어") {
            return this.replaceLastSyllable(stem, {
                ...decomposed,
                medialIndex: HANGUL_MEDIALS.indexOf("ㅙ"),
            });
        }

        /*
        * No contraction rule matched.
        *
        * 먹 -> 먹어 is handled above by batchim.
        * Other vowel-final stems simply receive 아/어.
        */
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




    private applyEuContraction(
    stem: string,
    lastSyllableIndex: number,
    decomposed: DecomposedSyllable
    ): string {
        /*
        * For final ㅡ, Korean normally looks to the preceding vowel
        * to determine 아 vs 어.
        *
        * If there is no preceding Korean vowel, default to 어.
        */

        const previousVowel = this.getPreviousVowel(
            stem,
            lastSyllableIndex
        );

        const replacementMedial =
            previousVowel === "ㅏ" || previousVowel === "ㅗ"
                ? "ㅏ"
                : "ㅓ";

        return this.replaceLastSyllable(stem, {
            ...decomposed,
            medialIndex: HANGUL_MEDIALS.indexOf(replacementMedial),
        });
    }

    private getPreviousVowel(
    value: string,
    beforeIndex: number
    ): string | null {
        for (let i = beforeIndex - 1; i >= 0; i--) {
            const decomposed = this.decomposeSyllable(value[i]);

            if (decomposed !== null) {
                return HANGUL_MEDIALS[decomposed.medialIndex];
            }
        }

        return null;
    }


}



