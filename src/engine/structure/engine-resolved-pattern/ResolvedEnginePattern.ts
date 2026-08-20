import type { ResolvedEngineSlot } from "../engine-resolved-slot/ResolvedEngineSlot";

export type ResolvedEnginePattern = {
    englishSlotValues: Record<string, string>;
    isComplete: boolean;
    koreanSlotValues: Record<string, string>;
    notes: string;
    resolvedSlotMorphemeIds: Record<string, string>;
    resolvedSlots: Record<string, ResolvedEngineSlot>;
};
