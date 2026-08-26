import { EngineGenerationProfile } from "../structure/engine-generation-profile/EngineGenerationProfile";

/* The two register profiles map across field for field; there were never any semantic frames to
migrate. A topic profile would be another entry here with the topic fields filled in and
registers left empty, rather than a second class. */
export const engineGenerationProfileTestData: EngineGenerationProfile[] = [
    new EngineGenerationProfile({
        id: "politeConversation",
        kind: "register",
        registers: ["polite"],
        blockedFormalities: ["slang"],
        preferredNaturalnessTags: ["common_spoken", "learner_friendly"],
        blockedNaturalnessTags: ["awkward_combo"],
        preferredTags: ["conversation", "spoken"],
        preferredPatternTags: ["spoken", "beginner"],
        preferredConstructionTypes: ["BasicStatement", "Preference", "Request", "Location"],
        weightBoost: 1.25,
        isEnabled: true,
        notes: "Default-friendly spoken register for polite learner sentences.",
    }),
    new EngineGenerationProfile({
        id: "casualConversation",
        kind: "register",
        registers: ["casual"],
        blockedFormalities: ["formal", "honorific"],
        preferredNaturalnessTags: ["common_spoken", "natural_casual"],
        blockedNaturalnessTags: ["too_formal", "awkward_combo"],
        preferredTags: ["conversation", "casual"],
        preferredPatternTags: ["spoken"],
        preferredConstructionTypes: ["BasicStatement", "Preference", "Question"],
        weightBoost: 1.2,
        isEnabled: true,
        notes: "Casual spoken profile for friendly everyday sentences.",
    }),
    /* The point of the merge: one profile can permit several speech levels, and generation rolls
    one per sentence. That is what turns the same pattern into 해, 해요, and 합니다 drills without
    the pronoun and the ending ever disagreeing. */
    new EngineGenerationProfile({
        id: "speechLevelDrill",
        kind: "register",
        registers: ["casual", "polite", "formal"],
        blockedFormalities: ["slang"],
        preferredNaturalnessTags: ["learner_friendly"],
        weightBoost: 1,
        isEnabled: true,
        notes: "Rolls a different speech level each generation for register practice.",
    }),
];
