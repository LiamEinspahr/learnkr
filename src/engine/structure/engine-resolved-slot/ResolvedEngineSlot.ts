import type { EngineMorpheme } from "../engine-morpheme/EngineMorpheme";
import type { EngineSlot } from "../engine-slot/EngineSlot";
import type { EngineSlotExclusionReason } from "./EngineSlotExclusionReason";

export type ResolvedEngineSlot = {
    slot: EngineSlot;
    morpheme: EngineMorpheme | null;
    korean: string;
    english: string;
    /* An included slot always contributes text. A morpheme slot therefore always holds a
    morpheme; only a literal is included while holding none. */
    isIncluded: boolean;
    needsAlteration: boolean;
    /* Null exactly when the slot is included. */
    exclusionReason: EngineSlotExclusionReason | null;
};
