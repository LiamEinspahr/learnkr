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
    /* This slot never resolves to the same morpheme as the named one. Two clauses drawing from
    one verb pool need it, or 운동하고 운동해요 comes up; without it, the pool had to be split
    by hand into two disjoint lists, which is what made those patterns so narrow. */
    differentFromSlotId: string | null;
    fallbackMorphemeId: string | null;
    requiredNumberSystem: EngineNumberSystem | null;
    minNumericValue: number | null;
    maxNumericValue: number | null;
    alterationDefinitionIds: EngineAlterationDefinitionId[];
    literalKorean: string;
    literalEnglish: string;
    notes: string;
    /* Shown to the learner under the generated sentence, unlike notes above, which is a comment
    to whoever is editing the pattern. Fires whenever the slot is included, whatever it resolved
    to, so it is for facts about the slot's job rather than about any one word. */
    learnerNote: string;
    /* The same, narrowed to one word in this one slot. A caveat like "있다 can sound
    disingenuous here" is true of 관심이 있다 and nonsense in 시간이 있다, so it cannot live on the
    morpheme; and a slot offering 있다/없다/많다 needs three different notes, so it cannot live on
    the slot either. Keyed by morpheme id, empty entries dropped on construction. */
    learnerNotesByMorphemeId: Record<string, string>;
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
    differentFromSlotId: null,
    fallbackMorphemeId: null,
    requiredNumberSystem: null,
    minNumericValue: null,
    maxNumericValue: null,
    alterationDefinitionIds: [],
    literalKorean: "",
    literalEnglish: "",
    notes: "",
    learnerNote: "",
    learnerNotesByMorphemeId: {},
};
