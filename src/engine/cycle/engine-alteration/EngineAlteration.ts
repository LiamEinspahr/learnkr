import type { ResolvedEngineSlot } from "../../structure/engine-resolved-slot/ResolvedEngineSlot";
import {
    doesDefinitionMatchSelection,
    getDefinitionGroups,
    getVariantGroupOrder,
    type EngineVariantSelection,
} from "../../structure/engine-variant/EngineVariant";
import { defaultEngineAlterationDefinitions } from "../../structure/engine-alteration-definition/DefaultEngineAlterationDefinitions";
import type {
    EngineAlterationCondition,
    EngineAlterationDefinition,
    EngineAlterationOperation,
    EngineAlterationRule,
    EngineAlterationTarget,
} from "../../structure/engine-alteration-definition/EngineAlterationDefinition";
import {
    applyAEO,
    attachFinalConsonant,
    getPredicateStem,
    getStemBatchim,
    removeEnding,
    removeFinalBatchim,
    replaceFinalBatchim,
} from "../../hangul/Hangul";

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
        resolvedSlots: Record<string, ResolvedEngineSlot>,
        activeVariants: EngineVariantSelection = {}
    ): Record<string, ResolvedEngineSlot> {
        const alteredResolvedSlots: Record<string, ResolvedEngineSlot> = { ...resolvedSlots };
        const orderedSlotIds = Object.keys(alteredResolvedSlots);

        for (const currentSlotId of orderedSlotIds) {
            this.alterResolvedSlot(
                currentSlotId,
                orderedSlotIds,
                alteredResolvedSlots,
                activeVariants
            );
        }

        return alteredResolvedSlots;
    }

    private alterResolvedSlot(
        currentSlotId: string,
        orderedSlotIds: string[],
        resolvedSlots: Record<string, ResolvedEngineSlot>,
        activeVariants: EngineVariantSelection
    ): void {
        const currentSlot = resolvedSlots[currentSlotId];

        if (!this.shouldAlterResolvedSlot(currentSlot)) {
            return;
        }

        const alterationDefinitions = this.selectAlterationDefinitions(
            currentSlot.slot.getAlterationDefinitionIds(),
            activeVariants
        );

        for (const alterationDefinition of alterationDefinitions) {
            this.applyAlterationDefinition(
                alterationDefinition,
                currentSlotId,
                orderedSlotIds,
                resolvedSlots
            );
        }
    }

    /* A slot lists every ending it can take — one per speech level, per tense, per whatever
    axes exist. Exactly one from each group survives, the one matching what this sentence rolled,
    and definitions claiming no group always apply because they are not endings at all.

    Groups are applied in a fixed rank so a construction lands before the ending that closes it,
    however the slot happened to list them. */
    private selectAlterationDefinitions(
        alterationDefinitionIds: string[],
        activeVariants: EngineVariantSelection
    ): EngineAlterationDefinition[] {
        const definitions = alterationDefinitionIds
            .map((alterationDefinitionId) => this.findAlterationDefinition(alterationDefinitionId))
            .filter((definition): definition is EngineAlterationDefinition => definition !== null);

        const unconditional = definitions.filter(
            (definition) => getDefinitionGroups(definition).length === 0
        );

        const chosenByGroup = new Map<string, EngineAlterationDefinition>();

        for (const definition of definitions) {
            const groups = getDefinitionGroups(definition);

            if (groups.length === 0) {
                continue;
            }

            /* A definition has to satisfy every group it claims, so an ending tagged
            { speechLevel, tense } only fires when both were rolled that way. */
            if (!doesDefinitionMatchSelection(definition, activeVariants)) {
                continue;
            }

            const key = groups.slice().sort().join("+");

            if (!chosenByGroup.has(key)) {
                chosenByGroup.set(key, definition);
            }
        }

        /* Nothing rolled, so nothing can be matched: fall back to the first tagged definition,
        which is how a pattern behaved before variants existed. */
        if (chosenByGroup.size === 0 && Object.keys(activeVariants).length === 0) {
            const firstTagged = definitions.find(
                (definition) => getDefinitionGroups(definition).length > 0
            );

            if (firstTagged !== undefined) {
                chosenByGroup.set("fallback", firstTagged);
            }
        }

        return [...unconditional, ...chosenByGroup.values()].sort((first, second) =>
            this.getDefinitionRank(first) - this.getDefinitionRank(second)
        );
    }

    private getDefinitionRank(definition: EngineAlterationDefinition): number {
        const groups = getDefinitionGroups(definition);

        if (groups.length === 0) {
            return 0;
        }

        return Math.min(...groups.map(getVariantGroupOrder));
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

        /* Only the phonological conditions need the word taken apart, so the derivation happens
        inside the branches that use it rather than ahead of a switch that usually discards it. */
        switch (condition.type) {
            case "categoryIs":
                return condition.values.includes(targetSlot.morpheme.getCategory());
            case "hasTag":
                return targetSlot.morpheme.getTags().includes(condition.value);
            case "lacksTag":
                return !targetSlot.morpheme.getTags().includes(condition.value);
            case "hasBatchim":
                return (getStemBatchim(targetSlot.korean) !== null) === condition.value;
            case "finalBatchimIs": {
                const finalBatchim = getStemBatchim(targetSlot.korean);

                return finalBatchim !== null && condition.values.includes(finalBatchim);
            }
            case "finalBatchimIsNot": {
                const finalBatchim = getStemBatchim(targetSlot.korean);

                return finalBatchim === null || !condition.values.includes(finalBatchim);
            }
            case "baseEndsWith":
                return condition.values.some((ending) => targetSlot.korean.endsWith(ending));
            case "stemEndsWith": {
                const stem = getPredicateStem(targetSlot.korean);

                return condition.values.some((ending) => stem.endsWith(ending));
            }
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
                return removeEnding(value, operation.value);
            case "replaceEnding":
                return value.endsWith(operation.from)
                    ? `${value.slice(0, -operation.from.length)}${operation.to}`
                    : value;
            case "append":
                return `${value}${operation.value}`;
            case "attachFinalConsonant":
                return attachFinalConsonant(value, operation.value);
            case "removeFinalBatchim":
                return removeFinalBatchim(value, operation.value);
            case "replaceFinalBatchim":
                return replaceFinalBatchim(value, operation.from, operation.to);
            case "applyAEO":
                return `${applyAEO(value)}${operation.suffix}`;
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

}
