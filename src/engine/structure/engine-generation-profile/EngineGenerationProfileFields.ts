import type { EngineMorphemeCategory } from "../engine-morpheme/EngineMorphemeCategory";
import type { EngineMorphemeFormality } from "../engine-morpheme/EngineMorphemeFormality";
import type { EngineConstructionType } from "../engine-pattern/EngineConstructionType";

/* What a profile is for, used to group them in the editor. It carries no behaviour: a profile
that fills in topic fields is a semantic one, a profile that fills in registers is a register
one, and nothing stops a profile from being both. The two used to be separate classes with the
same shape, which meant two axes and no way to add a third without a third class. */
export type EngineGenerationProfileKind =
    | "semantic"
    | "register"
    | "custom";

export type EngineGenerationProfileFields = {
    id: string;
    kind: EngineGenerationProfileKind;
    /* The speech levels this context permits. One is rolled per generation, and that single
    choice drives both the morphemes admitted and the ending the final verb takes — which is what
    keeps 저는 from ever landing on a casual ending. Empty means the profile leaves speech level
    alone and whatever the pattern already specifies stands. */
    registers: EngineMorphemeFormality[];
    /* Applied whatever the rolled register, for morphemes a context never wants. */
    blockedFormalities: EngineMorphemeFormality[];
    preferredNaturalnessTags: string[];
    blockedNaturalnessTags: string[];
    preferredTags: string[];
    blockedTags: string[];
    preferredCategories: EngineMorphemeCategory[];
    blockedCategories: EngineMorphemeCategory[];
    preferredPatternTags: string[];
    blockedPatternTags: string[];
    preferredConstructionTypes: EngineConstructionType[];
    blockedConstructionTypes: EngineConstructionType[];
    weightBoost: number;
    isEnabled: boolean;
    notes: string;
};

export type EngineGenerationProfileInput =
    Partial<EngineGenerationProfileFields> &
    Pick<EngineGenerationProfileFields, "id"> & {
        /* Read from configs written when register profiles were their own class. Speech levels
        lived here before they became something the engine rolls. */
        preferredFormalities?: EngineMorphemeFormality[];
    };

export const engineGenerationProfileFieldDefaults: Omit<EngineGenerationProfileFields, "id"> = {
    kind: "custom",
    registers: [],
    blockedFormalities: [],
    preferredNaturalnessTags: [],
    blockedNaturalnessTags: [],
    preferredTags: [],
    blockedTags: [],
    preferredCategories: [],
    blockedCategories: [],
    preferredPatternTags: [],
    blockedPatternTags: [],
    preferredConstructionTypes: [],
    blockedConstructionTypes: [],
    weightBoost: 1,
    isEnabled: true,
    notes: "",
};
