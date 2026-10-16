import { defaultEngineAlterationDefinitions } from "../engine/defaults/DefaultEngineAlterationDefinitions";
import { defaultEngineStructure } from "../engine/defaults/DefaultEngineStructure";
import type { EngineAlterationDefinition } from "../engine/structure/engine-alteration-definition/EngineAlterationDefinition";
import type { EngineMorpheme } from "../engine/structure/engine-morpheme/EngineMorpheme";
import type { EnginePattern } from "../engine/structure/engine-pattern/EnginePattern";
import type { EngineConfigListMap, EngineConfigPayload } from "./engineService";

/* The one place a saved engine config (or none) becomes the config the app works with. The
Engine page edits it and engine flashcards generate from it, so both go through here, and a card
always generates exactly what the Engine page would.

- No saved config: the shipped defaults throughout.
- A saved config: kept as it is, except that an empty profile, naturalness-tag, variant-group or
  template list falls back to that list's defaults (configs saved before a list existed have it
  empty). Patterns, morphemes and alteration rules are never filled in: an empty one is a choice.
- The editor's config lists are derived from the content when there are none, as before. */
export function applyEngineConfigDefaults(saved: EngineConfigPayload | null): EngineConfigPayload {
    const defaults = defaultEngineStructure;
    const orDefault = <T,>(values: T[] | undefined, fallback: T[]): T[] =>
        (values && values.length > 0 ? values : [...fallback]);
    const patterns = saved ? saved.patterns : [...defaults.getPatterns()];
    const morphemes = saved ? saved.morphemes : [...defaults.getMorphemes()];
    const alterationDefinitions = saved ? saved.alterationDefinitions : [...defaultEngineAlterationDefinitions];

    return {
        patterns,
        morphemes,
        alterationDefinitions,
        generationProfiles: orDefault(saved?.generationProfiles, defaults.getGenerationProfiles()),
        naturalnessTags: orDefault(saved?.naturalnessTags, defaults.getNaturalnessTags()),
        variantGroups: saved && Object.keys(saved.variantGroups).length > 0
            ? saved.variantGroups
            : { ...defaults.getVariantGroups() },
        variationControl: saved?.variationControl ?? defaults.getVariationControl(),
        morphemeTemplates: orDefault(saved?.morphemeTemplates, defaults.getMorphemeTemplates()),
        patternTemplates: orDefault(saved?.patternTemplates, defaults.getPatternTemplates()),
        alterationTemplates: orDefault(saved?.alterationTemplates, defaults.getAlterationTemplates()),
        constructionTemplates: orDefault(saved?.constructionTemplates, defaults.getConstructionTemplates()),
        configLists: saved
            ? withNumericCategories(saved.configLists, patterns, morphemes, alterationDefinitions)
            : getInitialConfigLists(patterns, morphemes, alterationDefinitions),
    };
}

/* Seeded only when nothing in the config carries a number, so a fresh config still has somewhere
to put its first counted noun. */
const SEED_NUMERIC_CATEGORIES = ["Quantity"];

/* The editor's dropdown vocabularies, read off what the config already uses. */
function getInitialConfigLists(
    patterns: EnginePattern[],
    morphemes: EngineMorpheme[],
    alterationDefinitions: EngineAlterationDefinition[]
): EngineConfigListMap {
    const constructionTypes = new Set<string>();
    const slotRoles = new Set<string>();
    const morphemeCategories = new Set<string>();
    const numericCategories = new Set<string>();
    const tags = new Set<string>();

    for (const morpheme of morphemes) {
        morphemeCategories.add(morpheme.getCategory());
        morpheme.getTags().forEach((tag) => tags.add(tag));

        if (morpheme.getNumberSystem() !== null || morpheme.getNumericValue() !== null) {
            numericCategories.add(morpheme.getCategory());
        }
    }

    for (const pattern of patterns) {
        constructionTypes.add(pattern.getConstructionType());
        pattern.getTags().forEach((tag) => tags.add(tag));

        for (const slot of pattern.getSlots()) {
            slotRoles.add(slot.getRole());
            morphemeCategories.add(slot.getCategory());
            slot.getAllowedTags().forEach((tag) => tags.add(tag));
            slot.getBlockedTags().forEach((tag) => tags.add(tag));

            if (
                slot.getRequiredNumberSystem() !== null ||
                slot.getMinNumericValue() !== null ||
                slot.getMaxNumericValue() !== null
            ) {
                numericCategories.add(slot.getCategory());
            }
        }
    }

    for (const alterationDefinition of alterationDefinitions) {
        for (const rule of alterationDefinition.rules) {
            for (const condition of rule.conditions) {
                if (condition.type === "hasTag" || condition.type === "lacksTag") {
                    tags.add(condition.value);
                }
            }
        }
    }

    return {
        constructionTypes: [...constructionTypes].sort(),
        slotRoles: [...slotRoles].sort(),
        morphemeCategories: [...morphemeCategories].sort(),
        /* Derived from whatever actually carries a number rather than hardcoded, since
        categories are data the user writes. */
        numericCategories: numericCategories.size > 0
            ? [...numericCategories].sort()
            : [...SEED_NUMERIC_CATEGORIES],
        tags: [...tags].sort(),
    };
}

/* A config saved before the numeric list existed has no entry for it, and the numeric fields key
off it. Deriving one from the saved data keeps those fields visible wherever they are already in
use, instead of hiding values that are still filtering generation. */
function withNumericCategories(
    configLists: EngineConfigListMap,
    patterns: EnginePattern[],
    morphemes: EngineMorpheme[],
    alterationDefinitions: EngineAlterationDefinition[]
): EngineConfigListMap {
    if (configLists.numericCategories !== undefined) {
        return configLists;
    }

    return {
        ...configLists,
        numericCategories: getInitialConfigLists(patterns, morphemes, alterationDefinitions).numericCategories,
    };
}
