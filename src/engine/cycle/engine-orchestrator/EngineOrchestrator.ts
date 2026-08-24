import { EngineMorpheme } from "../../structure/engine-morpheme/EngineMorpheme";
import { EnginePattern } from "../../structure/engine-pattern/EnginePattern";
import type { EngineSlot } from "../../structure/engine-slot/EngineSlot";

import { EngineAlteration } from "../engine-alteration/EngineAlteration";
import type { ResolvedEngineSlot } from "../../structure/engine-resolved-slot/ResolvedEngineSlot";
import type { ResolvedEnginePattern } from "../../structure/engine-resolved-pattern/ResolvedEnginePattern";
import type { EngineAlterationDefinition } from "../../structure/engine-alteration-definition/EngineAlterationDefinition";

export class EngineOrchestrator {
    private id: string;
    private notes: string;

    constructor(id: string, notes: string) {
        this.id = id;
        this.notes = notes;
    }

    /*Main orchestration method. It will read the pattern’s slots, 
    decide which optional slots are included, pick morphemes for each 
    included slot, and return the resolved values needed by*/
    public resolvePattern(
        pattern: EnginePattern,
        morphemes: EngineMorpheme[],
        alterationDefinitions?: EngineAlterationDefinition[],
        lockedSlotMorphemeIds: Record<string, string> = {}
    ): ResolvedEnginePattern {

        const resolvedSlots: Record<string, ResolvedEngineSlot> = {};
        const resolvedSlotMorphemeIds: Record<string, string> = {};

        let isComplete = true;


        for (const slot of pattern.getSlots()) {
            const slotId = slot.getId();

            /* A locked slot keeps the morpheme the practice UI pinned, so it is always
            included even when it is optional. Alteration still runs over every slot
            afterwards, letting particles adapt as unlocked neighbours change. */
            const lockedMorpheme = this.findLockedMorphemeForSlot(
                slotId,
                morphemes,
                lockedSlotMorphemeIds
            );

            const shouldIncludeSlot = lockedMorpheme !== null || this.shouldIncludeSlot(slot);

            if(!shouldIncludeSlot) {
                resolvedSlots[slotId] = {
                    slot,
                    morpheme: null,
                    korean: "",
                    english: "",
                    isIncluded: false,
                    needsAlteration: false,
                };

                continue;
            }

            const morpheme = lockedMorpheme ?? this.findMorphemeForSlot(
                slot,
                morphemes,
                resolvedSlotMorphemeIds
            );

            if (morpheme === null) {
                resolvedSlots[slotId] = {
                    slot,
                    morpheme: null,
                    korean: "",
                    english: "",
                    isIncluded: true,
                    needsAlteration: false,
                };

                if (slot.getIsRequired()) {
                    isComplete = false;
                }

                continue;
            }

            resolvedSlots[slotId] = {
                slot,
                morpheme,
                korean: morpheme.getKorean(),
                english: morpheme.getEnglish(),
                isIncluded: true,
                needsAlteration: this.shouldSlotNeedAlteration(slot),
            };

            resolvedSlotMorphemeIds[slotId] = morpheme.getId();
        }

        const alteration = new EngineAlteration(
            "defaultAlteration",
            "Alteration pass for generated engine output.",
            alterationDefinitions
        );

        const alteredResolvedSlots = alteration.alterResolvedSlots(resolvedSlots);
        const koreanSlotValues = this.getKoreanSlotValues(alteredResolvedSlots);
        const englishSlotValues = this.getEnglishSlotValues(alteredResolvedSlots);

        return {
            englishSlotValues,
            isComplete,
            koreanSlotValues,
            notes: "Resolved from engine pattern.",
            resolvedSlotMorphemeIds,
            resolvedSlots: alteredResolvedSlots,
        };

    }

    /* Decides whether a slot should appear in this generation. 
    Required slots always get included. Optional slots use chanceToInclude */   
    private shouldIncludeSlot(
        slot: EngineSlot
    ): boolean {
        if (slot.getIsRequired()) {
            return true;
        }

        return Math.random() < slot.getChanceToInclude();
    }

    private shouldSlotNeedAlteration(
        slot: EngineSlot
    ): boolean {
        return slot.getAlterationDefinitionIds().length > 0;
    }

    private getKoreanSlotValues(
        resolvedSlots: Record<string, ResolvedEngineSlot>
    ): Record<string, string> {
        const koreanSlotValues: Record<string, string> = {};

        for (const slotId in resolvedSlots) {
            koreanSlotValues[slotId] = resolvedSlots[slotId].korean;
        }

        return koreanSlotValues;
    }

    private getEnglishSlotValues(
        resolvedSlots: Record<string, ResolvedEngineSlot>
    ): Record<string, string> {
        const englishSlotValues: Record<string, string> = {};

        for (const slotId in resolvedSlots) {
            englishSlotValues[slotId] = resolvedSlots[slotId].english;
        }

        return englishSlotValues;
    }

    /* Finds the best morpheme for a specific slot. It will filter by category, 
    enabled status, allowed tags, blocked tags, and eventually linked slot logic 
    like counters. */  
    private findMorphemeForSlot(
        slot: EngineSlot, // what kind of thing this slot needs
        morphemes: EngineMorpheme[], // all possible choices
        resolvedSlotMorphemeIds: Record<string, string> // previous choices this slot may depend on
    ): EngineMorpheme | null {
        
        // obtain the relevant information

        const category = slot.getCategory();
        const whitelistTags = slot.getAllowedTags();
        const blacklistTags = slot.getBlockedTags();
        const requiredNumberSystem = slot.getRequiredNumberSystem();
        const allowedMorphemeIds = slot.getAllowedMorphemeIds();
        const hasExplicitMorphemes = allowedMorphemeIds.length > 0;

        const allPotentialCandidates = morphemes.filter((morpheme) => {
            if(!morpheme.getIsEnabled()) {
                return false;
            }

            if(morpheme.getCategory() !== category) {
                return false;
            }

            if (
                requiredNumberSystem !== null &&
                morpheme.getNumberSystem() !== requiredNumberSystem
            ) {
                return false;
            }

            if (!this.doesMorphemeMatchNumericRange(morpheme, slot)) {
                return false;
            }

            /* Naming a morpheme is an affirmative statement about that one morpheme, so it is
            admitted whatever the tag rules say. Everything else still goes through them, which
            lets a slot mix the two: all drinks tagged cafe_related, plus water. */
            if (allowedMorphemeIds.includes(morpheme.getId())) {
                return true;
            }

            /* A slot that names morphemes and sets no allowed tags is asking for exactly those
            morphemes, so an absent tag rule admits nothing rather than everything. */
            if (hasExplicitMorphemes && whitelistTags.length === 0) {
                return false;
            }

            const currentMorphemeTags = morpheme.getTags();

            const currentMorphemeHasBlockedTag =
                this.getSharedTags(blacklistTags, currentMorphemeTags).length > 0;

            if (currentMorphemeHasBlockedTag) {
                return false;
            }

            const matchesAllowedTags =
                whitelistTags.length === 0 ||
                this.getSharedTags(whitelistTags, currentMorphemeTags).length === whitelistTags.length;

            return matchesAllowedTags;
        });

        const linkedSlotId = slot.getLinkedSlotId();

        /* When a slot declares a link, agreement with the linked morpheme is mandatory, so a
        failure here returns null rather than continuing on to the unlinked candidate pool.
        Falling through would hand back a morpheme that disagrees with its partner, such as the
        wrong counter for a noun, while the pattern still reported itself as complete.

        Agreement is an intersection over the full tag lists, which is only safe because
        counters carry nothing but their *_counter tags. Linking two content words, both of
        which carry semantic tags, would need agreement scoped to a specific tag namespace. */
        if (linkedSlotId !== null) {
            const linkedMorphemeId = resolvedSlotMorphemeIds[linkedSlotId];

            if (linkedMorphemeId === undefined) {
                return null;
            }

            const linkedMorpheme = this.findMorphemeById(linkedMorphemeId, morphemes);

            if (linkedMorpheme === null) {
                return null;
            }

            const linkedCandidates = allPotentialCandidates.filter((candidate) =>
                this.getSharedTags(candidate.getTags(), linkedMorpheme.getTags()).length > 0
            );

            return linkedCandidates[Math.floor(Math.random() * linkedCandidates.length)] ?? null;
        }


        const selectedMorpheme =
            allPotentialCandidates[Math.floor(Math.random() * allPotentialCandidates.length)] ?? null;

        if (selectedMorpheme !== null) {
            return selectedMorpheme;
        }

        const fallbackMorphemeId = slot.getFallbackMorphemeId();

        if (fallbackMorphemeId === null) {
            return null;
        }

        const fallbackMorpheme = this.findMorphemeById(fallbackMorphemeId, morphemes);

        if (
            fallbackMorpheme === null ||
            !fallbackMorpheme.getIsEnabled() ||
            fallbackMorpheme.getCategory() !== category ||
            (
                fallbackMorpheme.getNumberSystem() !== slot.getRequiredNumberSystem() &&
                slot.getRequiredNumberSystem() !== null
            ) ||
            !this.doesMorphemeMatchNumericRange(fallbackMorpheme, slot) ||
            /* Matches the candidate pool above: a morpheme the slot names is exempt from the
            tag rules, so a named fallback is not blocked by them either. */
            (
                !allowedMorphemeIds.includes(fallbackMorphemeId) &&
                this.getSharedTags(blacklistTags, fallbackMorpheme.getTags()).length > 0
            )
        ) {
            return null;
        }

        return fallbackMorpheme;
    }

    /* Returns the morpheme a slot has been pinned to for this generation, or null when the
    slot is unlocked or the pinned morpheme no longer exists. */
    private findLockedMorphemeForSlot(
        slotId: string,
        morphemes: EngineMorpheme[],
        lockedSlotMorphemeIds: Record<string, string>
    ): EngineMorpheme | null {
        const lockedMorphemeId = lockedSlotMorphemeIds[slotId];

        if (lockedMorphemeId === undefined) {
            return null;
        }

        return this.findMorphemeById(lockedMorphemeId, morphemes);
    }

    /* Looks up one specific morpheme by ID. Mainly useful for fallbacks
    like fallbackMorphemeId */
    private findMorphemeById(
        morphemeId: string,
        morphemes: EngineMorpheme[]
    ): EngineMorpheme | null {
        return morphemes.find((morpheme) =>
            morpheme.getId() === morphemeId
        ) ?? null;
    }

    private doesMorphemeMatchNumericRange(
        morpheme: EngineMorpheme,
        slot: EngineSlot
    ): boolean {
        const minNumericValue = slot.getMinNumericValue();
        const maxNumericValue = slot.getMaxNumericValue();

        if (minNumericValue === null && maxNumericValue === null) {
            return true;
        }

        const numericValue = morpheme.getNumericValue();

        if (numericValue === null) {
            return false;
        }

        if (minNumericValue !== null && numericValue < minNumericValue) {
            return false;
        }

        if (maxNumericValue !== null && numericValue > maxNumericValue) {
            return false;
        }

        return true;
    }

    /* Compares two tag lists and returns the tags they have in common. 
    Useful for compatibility checks, especially things like countedNoun 
    and counterClassifier. */
    private getSharedTags(
        firstTags: string[],
        secondTags: string[]
    ): string[] {
        return firstTags.filter((tag) => secondTags.includes(tag));
    }

}
