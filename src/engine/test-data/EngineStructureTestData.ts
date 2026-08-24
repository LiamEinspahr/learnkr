import { EngineStructure } from "../structure/EngineStructure";
import { engineMorphemeTestData } from "./EngineMorphemeTestData";
import { enginePatternTestData } from "./EnginePatternTestData";
import { engineGenerationProfileTestData } from "./EngineGenerationProfileTestData";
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
    engineGenerationProfileTestData,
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
