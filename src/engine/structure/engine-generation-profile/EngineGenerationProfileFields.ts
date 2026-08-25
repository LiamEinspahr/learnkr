import type { EngineMorphemeCategory } from "../engine-morpheme/EngineMorphemeCategory";
import type { EngineMorphemeFormality } from "../engine-morpheme/EngineMorphemeFormality";
import type { EngineConstructionType } from "../engine-pattern/EngineConstructionType";
import type { EngineVariantOptions } from "../engine-variant/EngineVariant";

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
    /* What this context permits on each axis: { speechLevel: [...], tense: [...] }. One value
    per group is rolled for each sentence, and that single decision drives both which morphemes
    are admitted and which ending the verb takes. A group left out is left alone.

    Holding two axes fixed and varying a third is what makes one pattern several exercises:
    same tense, three speech levels drills register; same level, three tenses drills tense. */
    variants: EngineVariantOptions;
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
        /* Speech levels lived in their own field before variants became a map. */
        registers?: EngineMorphemeFormality[];
        /* And before that again, when a register profile was its own class. */
        preferredFormalities?: EngineMorphemeFormality[];
    };

export const engineGenerationProfileFieldDefaults: Omit<EngineGenerationProfileFields, "id"> = {
    kind: "custom",
    variants: {},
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
