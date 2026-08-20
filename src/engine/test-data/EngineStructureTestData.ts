import { EngineStructure } from "../structure/EngineStructure";
import { engineMorphemeTestData } from "./EngineMorphemeTestData";
import { enginePatternTestData } from "./EnginePatternTestData";
import { engineRegisterProfileTestData } from "./EngineRegisterProfileTestData";
import {
    engineAlterationTemplateTestData,
    engineConstructionTemplateTestData,
    engineMorphemeTemplateTestData,
    enginePatternTemplateTestData,
} from "./EngineTemplateTestData";
import { engineVariationControlTestData } from "./EngineVariationControlTestData";

export const engineStructureTestData = new EngineStructure(
    "testEngineStructure",
    engineMorphemeTestData,
    enginePatternTestData,
    true,
    "Starter engine structure for testing generation with sample morphemes and patterns.",
    [],
    engineRegisterProfileTestData,
    [
        "common_spoken",
        "learner_friendly",
        "natural_casual",
        "too_formal",
        "awkward_combo",
        "needs_context",
    ],
    engineVariationControlTestData,
    engineMorphemeTemplateTestData,
    enginePatternTemplateTestData,
    engineAlterationTemplateTestData,
    engineConstructionTemplateTestData
);
