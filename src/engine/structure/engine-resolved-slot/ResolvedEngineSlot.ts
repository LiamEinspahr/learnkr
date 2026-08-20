import type { EngineMorpheme } from "../engine-morpheme/EngineMorpheme";
import type { EngineSlot } from "../engine-slot/EngineSlot";

export type ResolvedEngineSlot = {
    slot: EngineSlot;
    morpheme: EngineMorpheme | null;
    korean: string;
    english: string;
    isIncluded: boolean;
    needsAlteration: boolean;
};
