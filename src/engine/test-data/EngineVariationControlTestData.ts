import { EngineVariationControl } from "../structure/engine-variation-control/EngineVariationControl";

export const engineVariationControlTestData: EngineVariationControl[] = [
    new EngineVariationControl(
        "samePatternNewMorphemes",
        "samePatternNewMorphemes",
        null,
        [],
        null,
        null,
        null,
        null,
        [],
        [],
        [],
        [],
        [],
        [],
        true,
        "Keep the selected pattern but choose different morphemes."
    ),
    new EngineVariationControl(
        "politeRegisterVariation",
        "sameMeaningDifferentRegister",
        null,
        [],
        null,
        null,
        null,
        "politeConversation",
        [],
        [],
        [],
        [],
        [],
        [],
        true,
        "Try to regenerate the same idea with a polite register profile."
    ),
];
