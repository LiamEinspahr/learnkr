import type { ResolvedEngineSlot } from "../engine-resolved-slot/ResolvedEngineSlot";
import type { EngineVariantSelection } from "../engine-variant/EngineVariant";

export type ResolvedEnginePattern = {
    /* What this generation rolled. The renderer reads it to pick an English template, and it is
    the only record of why one ending fired rather than another. */
    activeVariants: EngineVariantSelection;
    englishSlotValues: Record<string, string>;
    isComplete: boolean;
    koreanSlotValues: Record<string, string>;
    notes: string;
    resolvedSlotMorphemeIds: Record<string, string>;
    resolvedSlots: Record<string, ResolvedEngineSlot>;
};
