import type { EngineAlterationDefinitionId } from "../engine-alteration-definition/EngineAlterationDefinition";
import type { EngineMorphemeCategory } from "../engine-morpheme/EngineMorphemeCategory";
import type { EngineNumberSystem } from "../engine-morpheme/EngineNumberSystem";
import type { EngineSlotKind } from "./EngineSlotKind";
import type { EngineSlotRole } from "./EngineSlotRole";

/* The one description of what a slot is. EngineSlot is built from it, serializes back to it,
and pattern templates store it, so a new slot field is declared here and nowhere else. Before
this, the same field list was written out four times over and adding one meant nine edits that
nothing checked were consistent. */
export type EngineSlotFields = {
    id: string;
    kind: EngineSlotKind;
    category: EngineMorphemeCategory;
    role: EngineSlotRole;
    isRequired: boolean;
    chanceToInclude: number;
    allowedTags: string[];
    blockedTags: string[];
    allowedMorphemeIds: string[];
    linkedSlotId: string | null;
    requiresSlotId: string | null;
    /* The inverse: this slot appears only while the named one is absent. Pairing an optional
    slot with a required one excluded by it makes an either/or — 물 두 잔 주세요 or 물 좀 주세요,
    exactly one every time, never both and never neither. */
    excludedBySlotId: string | null;
    fallbackMorphemeId: string | null;
    requiredNumberSystem: EngineNumberSystem | null;
    minNumericValue: number | null;
    maxNumericValue: number | null;
    alterationDefinitionIds: EngineAlterationDefinitionId[];
    literalKorean: string;
    literalEnglish: string;
    notes: string;
};

/* What callers hand to EngineSlot. Only the id has no sensible default, and stored configs
written before a field existed simply omit it, so the same type covers construction and
deserialization. */
export type EngineSlotInput =
    Partial<EngineSlotFields> &
    Pick<EngineSlotFields, "id"> & {
        /* Written by a config shape that held one alteration id instead of a list. Read on
        construction and never written back, so documents from that era still load. */
        alterationDefinitionId?: EngineAlterationDefinitionId;
    };

export const engineSlotFieldDefaults: Omit<EngineSlotFields, "id"> = {
    kind: "morpheme",
    category: "",
    role: "",
    isRequired: true,
    chanceToInclude: 1,
    allowedTags: [],
    blockedTags: [],
    allowedMorphemeIds: [],
    linkedSlotId: null,
    requiresSlotId: null,
    excludedBySlotId: null,
    fallbackMorphemeId: null,
    requiredNumberSystem: null,
    minNumericValue: null,
    maxNumericValue: null,
    alterationDefinitionIds: [],
    literalKorean: "",
    literalEnglish: "",
    notes: "",
};
