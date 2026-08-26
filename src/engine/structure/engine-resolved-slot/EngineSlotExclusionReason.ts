/* Why a slot contributed nothing to this generation. Every dropped slot renders as an empty
string, so without this the three causes are indistinguishable in the output — and they are very
different problems: a deliberate variation, a companion that left, or a slot that went looking
in the lexicon and came back with nothing.

Completeness reads this too. Only noMorphemeFound is a failure; a slot dropped because its
companion is absent was required within a phrase that itself left. */
export type EngineSlotExclusionReason =
    /* A slot named by requiresSlotId, or the partner named by linkedSlotId, is not present. */
    | "dependencyUnmet"
    /* A slot it cannot coexist with is present, so this one stood down. */
    | "excludedBySlot"
    /* The chance roll left it out this time. */
    | "notSelected"
    /* Neither the eligible pool nor the fallback could fill it. */
    | "noMorphemeFound";
