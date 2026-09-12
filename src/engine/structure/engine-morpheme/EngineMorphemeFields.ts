import type { EngineMorphemeCategory } from "./EngineMorphemeCategory";
import type { EngineMorphemeFormality } from "./EngineMorphemeFormality";
import type { EngineNumberSystem } from "./EngineNumberSystem";

/* The one description of a morpheme, matching what EngineSlotFields does for slots. */
export type EngineMorphemeFields = {
    id: string;
    korean: string;
    english: string;
    category: EngineMorphemeCategory;
    tags: string[];
    naturalnessTags: string[];
    isEnabled: boolean;
    /* Which speech levels this word suits, rather than one. 저 is the humble pronoun for both
    해요 and 합니다, so a single value could not place it: it was tagged polite and then vanished
    from formal sentences. An empty list means the word is register-neutral — 커피 is 커피 however
    politely you ask for it — which is most of the lexicon. */
    formalities: EngineMorphemeFormality[];
    numberSystem: EngineNumberSystem | null;
    numericValue: number | null;
    notes: string;
    /* Shown to the learner wherever this word appears, unlike notes above, which is a comment to
    whoever is editing the lexicon. For what is true of the word everywhere — 님 attaches to a
    title, 께서 is the honorific subject marker. Anything only true in one frame belongs on the
    slot instead, or it will fire in the frames that make it false. */
    learnerNote: string;
};

export type EngineMorphemeInput =
    Partial<EngineMorphemeFields> &
    Pick<EngineMorphemeFields, "id"> & {
        /* Written when a morpheme carried exactly one formality, and when batchim was typed by
        hand rather than read off the Korean. Both are read here and never written back. */
        formality?: EngineMorphemeFormality;
        hasBatchim?: boolean;
    };

export const engineMorphemeFieldDefaults: Omit<EngineMorphemeFields, "id"> = {
    korean: "",
    english: "",
    category: "",
    tags: [],
    naturalnessTags: [],
    isEnabled: true,
    formalities: [],
    numberSystem: null,
    numericValue: null,
    notes: "",
    learnerNote: "",
};
