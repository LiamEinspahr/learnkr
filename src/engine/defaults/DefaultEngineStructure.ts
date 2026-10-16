import { EngineStructure } from "../structure/EngineStructure";
import { defaultEngineMorphemes } from "./DefaultEngineMorphemes";
import { defaultEnginePatterns } from "./DefaultEnginePatterns";
import { defaultEngineGenerationProfiles } from "./DefaultEngineGenerationProfiles";
import {
    defaultEngineAlterationTemplates,
    defaultEngineConstructionTemplates,
    defaultEngineMorphemeTemplates,
    defaultEnginePatternTemplates,
} from "./DefaultEngineTemplates";
import { defaultEngineVariationControl } from "./DefaultEngineVariationControl";

export const defaultEngineStructure = new EngineStructure(
    "defaultEngineStructure",
    defaultEngineMorphemes,
    defaultEnginePatterns,
    true,
    "The shipped starter structure: what a new Engine config begins with, and what any list a saved config leaves empty falls back to.",
    defaultEngineGenerationProfiles,
    [
        "common_spoken",
        "learner_friendly",
        "natural_casual",
        "too_formal",
        "awkward_combo",
        "needs_context",
    ],
    defaultEngineVariationControl,
    defaultEngineMorphemeTemplates,
    defaultEnginePatternTemplates,
    defaultEngineAlterationTemplates,
    defaultEngineConstructionTemplates,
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
