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
    engineConstructionTemplateTestData,
    /* Speech level and honorification are separate systems: the ending marks how the listener is
    treated, -(으)시- marks how the subject is. Held as one axis they could not co-occur, so
    있으십니까 was unreachable and any word restricted to polite/formal dropped out of every
    honorific sentence. speechLevel values must stay EngineMorphemeFormality members — they are
    cast when morphemes are filtered. */
    {
        speechLevel: ["casual", "polite", "formal"],
        honorific: ["plain", "subject"],
        tense: ["present", "past", "future"],
    }
);
