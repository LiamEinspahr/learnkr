import type { EngineSlotExclusionReason } from "../engine-resolved-slot/EngineSlotExclusionReason";
import type { ResolvedEngineSlot } from "../engine-resolved-slot/ResolvedEngineSlot";
import type { EngineSlotKind } from "../engine-slot/EngineSlotKind";

/* What one slot did in one generation, as plain data.

ResolvedEngineSlot is the working record: it holds the slot and morpheme objects themselves,
which is exactly what the resolution passes need and exactly what an output must not keep. An
output is held in page state, exported as JSON, and read long after the config that produced it
was edited, so it carries a flat snapshot instead of live references into the lexicon.

Every slot the pattern declares appears here, included or not. A dropped slot renders as an
empty string in the sentence, so without the reason the three ways a slot can vanish are
indistinguishable — and they are very different problems. */
export type EngineOutputSlotDetail = {
    slotId: string;
    role: string;
    category: string;
    kind: EngineSlotKind;
    isRequired: boolean;
    isIncluded: boolean;
    /* Null exactly when the slot is included, mirroring ResolvedEngineSlot. */
    exclusionReason: EngineSlotExclusionReason | null;
    /* Null for a literal, which carries its own text, and for any excluded slot. */
    morphemeId: string | null;
    /* The morpheme as the lexicon stores it. Alteration rewrites korean below, so the dictionary
    form is the only way to see that 먹다 became 먹어요 rather than having to infer it. */
    baseKorean: string | null;
    /* The text this slot actually contributed, after alteration. Empty when it contributed none. */
    korean: string;
    english: string;
};

/* Built from the altered slots rather than the raw ones, so korean and english are the strings
that reached the sentence. Object order is the pattern's slot order, which is the order these
read in. */
export function buildOutputSlotDetails(
    resolvedSlots: Record<string, ResolvedEngineSlot>
): EngineOutputSlotDetail[] {
    return Object.values(resolvedSlots).map((resolvedSlot) => ({
        slotId: resolvedSlot.slot.getId(),
        role: resolvedSlot.slot.getRole(),
        category: resolvedSlot.slot.getCategory(),
        kind: resolvedSlot.slot.getKind(),
        isRequired: resolvedSlot.slot.getIsRequired(),
        isIncluded: resolvedSlot.isIncluded,
        exclusionReason: resolvedSlot.exclusionReason,
        morphemeId: resolvedSlot.morpheme?.getId() ?? null,
        baseKorean: resolvedSlot.morpheme?.getKorean() ?? null,
        korean: resolvedSlot.korean,
        english: resolvedSlot.english,
    }));
}
