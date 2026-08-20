import { EngineRegisterProfile } from "../structure/engine-register-profile/EngineRegisterProfile";

export const engineRegisterProfileTestData: EngineRegisterProfile[] = [
    new EngineRegisterProfile(
        "politeConversation",
        ["neutral", "polite"],
        ["slang"],
        ["common_spoken", "learner_friendly"],
        ["awkward_combo"],
        ["conversation", "spoken"],
        [],
        [],
        [],
        ["spoken", "beginner"],
        [],
        ["BasicStatement", "Preference", "Request", "Location"],
        [],
        1.25,
        true,
        "Default-friendly spoken register for polite learner sentences."
    ),
    new EngineRegisterProfile(
        "casualConversation",
        ["neutral", "casual"],
        ["formal", "honorific"],
        ["common_spoken", "natural_casual"],
        ["too_formal", "awkward_combo"],
        ["conversation", "casual"],
        [],
        [],
        [],
        ["spoken"],
        [],
        ["BasicStatement", "Preference", "Question"],
        [],
        1.2,
        true,
        "Casual spoken profile for friendly everyday sentences."
    ),
];
