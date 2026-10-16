import { EngineStructure } from "../../../engine/structure/EngineStructure";
import { applyEngineConfigDefaults } from "../../../services/engineConfigDefaults";
import type { EngineConfigPayload } from "../../../services/engineService";
import type { EngineRuntime } from "./EngineCardGeneration";

/* The Engine page's saved config as a structure flashcards can generate with. The fallbacks are
the Engine page's own, applied by the same function (applyEngineConfigDefaults), so a card
generates exactly what the Engine page would. */
export function buildEngineRuntime(saved: EngineConfigPayload | null): EngineRuntime {
    const config = applyEngineConfigDefaults(saved);
    const structure = new EngineStructure(
        "flashcardEngineStructure",
        config.morphemes,
        config.patterns,
        true,
        "The Engine page's structure, for engine flashcards.",
        config.generationProfiles,
        config.naturalnessTags,
        config.variationControl,
        config.morphemeTemplates,
        config.patternTemplates,
        config.alterationTemplates,
        config.constructionTemplates,
        config.variantGroups
    );

    return { alterationDefinitions: config.alterationDefinitions, structure };
}
