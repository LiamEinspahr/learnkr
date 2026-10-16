import { defaultEngineAlterationDefinitions } from "../../../engine/structure/engine-alteration-definition/DefaultEngineAlterationDefinitions";
import { EngineStructure } from "../../../engine/structure/EngineStructure";
import { engineStructureTestData } from "../../../engine/test-data/EngineStructureTestData";
import type { EngineConfigPayload } from "../../../services/engineService";
import type { EngineRuntime } from "./EngineCardGeneration";

/* The Engine page's saved config as a structure flashcards can generate with. The fallbacks are
the Engine page's own — no saved config means the shipped defaults, and an empty list in a saved
config means that list's defaults — so a card generates exactly what the Engine page would. */
export function buildEngineRuntime(saved: EngineConfigPayload | null): EngineRuntime {
    const defaults = engineStructureTestData;
    const orDefault = <T,>(values: T[] | undefined, fallback: T[]): T[] => (values && values.length > 0 ? values : fallback);
    const structure = new EngineStructure(
        "flashcardEngineStructure",
        saved ? saved.morphemes : defaults.getMorphemes(),
        saved ? saved.patterns : defaults.getPatterns(),
        true,
        "The Engine page's structure, for engine flashcards.",
        orDefault(saved?.generationProfiles, defaults.getGenerationProfiles()),
        orDefault(saved?.naturalnessTags, defaults.getNaturalnessTags()),
        saved?.variationControl ?? defaults.getVariationControl(),
        orDefault(saved?.morphemeTemplates, defaults.getMorphemeTemplates()),
        orDefault(saved?.patternTemplates, defaults.getPatternTemplates()),
        orDefault(saved?.alterationTemplates, defaults.getAlterationTemplates()),
        orDefault(saved?.constructionTemplates, defaults.getConstructionTemplates()),
        saved && Object.keys(saved.variantGroups).length > 0 ? saved.variantGroups : { ...defaults.getVariantGroups() }
    );

    return { alterationDefinitions: saved ? saved.alterationDefinitions : [...defaultEngineAlterationDefinitions], structure };
}
