import { EngineStructure } from "../structure/EngineStructure";
import { engineMorphemeTestData } from "./EngineMorphemeTestData";
import { enginePatternTestData } from "./EnginePatternTestData";

export const engineStructureTestData = new EngineStructure(
    "testEngineStructure",
    engineMorphemeTestData,
    enginePatternTestData,
    true,
    "Starter engine structure for testing generation with sample morphemes and patterns."
);
