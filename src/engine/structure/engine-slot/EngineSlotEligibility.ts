import type { EngineMorpheme } from "../engine-morpheme/EngineMorpheme";
import type { EngineSlot } from "./EngineSlot";

/* Who may stand in a slot, as pure functions rather than orchestrator methods.

These were private to EngineOrchestrator, which was fine while generation was the only caller.
The slot editor now shows the pool a slot resolves to, and a second implementation of these rules
would drift from the first in exactly the places they are least obvious — allowedMorphemeIds
bypassing tag rules, allowedTags matching on all rather than any, the fallback being admitted on
structure alone. One copy, read by both. */

/* Compares two tag lists and returns the tags they have in common. Useful for compatibility
checks, especially things like countedNoun and counterClassifier. */
export function getSharedTags(firstTags: string[], secondTags: string[]): string[] {
    return firstTags.filter((tag) => secondTags.includes(tag));
}

export function doesMorphemeMatchNumericRange(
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

/* What the slot demands of a morpheme's shape rather than its meaning. Nothing overrides
these: a Drink slot cannot hold a Person however emphatically the morpheme was named. */
export function doesMorphemeMatchSlotStructure(
    morpheme: EngineMorpheme,
    slot: EngineSlot
): boolean {
    if (!morpheme.getIsEnabled()) {
        return false;
    }

    if (morpheme.getCategory() !== slot.getCategory()) {
        return false;
    }

    const requiredNumberSystem = slot.getRequiredNumberSystem();

    if (
        requiredNumberSystem !== null &&
        morpheme.getNumberSystem() !== requiredNumberSystem
    ) {
        return false;
    }

    return doesMorphemeMatchNumericRange(morpheme, slot);
}

export function doesMorphemeMatchSlotTagRules(
    morpheme: EngineMorpheme,
    slot: EngineSlot
): boolean {
    const allowedTags = slot.getAllowedTags();
    const morphemeTags = morpheme.getTags();

    /* A slot that names morphemes and sets no allowed tags is asking for exactly those
    morphemes, so an absent tag rule admits nothing rather than everything. */
    if (slot.getAllowedMorphemeIds().length > 0 && allowedTags.length === 0) {
        return false;
    }

    if (getSharedTags(slot.getBlockedTags(), morphemeTags).length > 0) {
        return false;
    }

    return allowedTags.length === 0 ||
        getSharedTags(allowedTags, morphemeTags).length === allowedTags.length;
}

/* The single answer to "may this morpheme stand in this slot". Pool selection and the
fallback both come through here for the structural half, so the two cannot drift into
disagreeing about what the slot accepts. */
export function isMorphemeEligibleForSlot(
    morpheme: EngineMorpheme,
    slot: EngineSlot
): boolean {
    if (!doesMorphemeMatchSlotStructure(morpheme, slot)) {
        return false;
    }

    /* Naming a morpheme is an affirmative statement about that one morpheme, so it is
    admitted whatever the tag rules say. Everything else still goes through them, which
    lets a slot mix the two: all drinks tagged cafe_related, plus water. */
    if (slot.getAllowedMorphemeIds().includes(morpheme.getId())) {
        return true;
    }

    return doesMorphemeMatchSlotTagRules(morpheme, slot);
}

/* Every word this slot could produce, in lexicon order.

The fallback is unioned in rather than filtered for: it is admitted on structure alone, so a
fallback carrying a blocked tag still fires and still belongs in any list claiming to show what
this slot can say. Leaving it out would hide it from the notes editor precisely when the pool is
empty and the fallback is the only word that ever appears.

The profile filter is deliberately not applied. It narrows the pool per generation, not per slot,
so folding it in here would make a slot's pool depend on which profile happens to be selected
somewhere else. A literal carries its own text and draws from no pool at all. */
export function getEligibleMorphemesForSlot(
    slot: EngineSlot,
    morphemes: EngineMorpheme[]
): EngineMorpheme[] {
    if (slot.getIsLiteral()) {
        return [];
    }

    const fallbackMorphemeId = slot.getFallbackMorphemeId();

    return morphemes.filter((morpheme) => {
        if (isMorphemeEligibleForSlot(morpheme, slot)) {
            return true;
        }

        return morpheme.getId() === fallbackMorphemeId &&
            doesMorphemeMatchSlotStructure(morpheme, slot);
    });
}
