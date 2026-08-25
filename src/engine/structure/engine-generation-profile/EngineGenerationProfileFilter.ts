import type { EngineMorpheme } from "../engine-morpheme/EngineMorpheme";
import type { EngineMorphemeFormality } from "../engine-morpheme/EngineMorphemeFormality";
import type { EnginePattern } from "../engine-pattern/EnginePattern";
import type { EngineGenerationProfile } from "./EngineGenerationProfile";
import { SPEECH_LEVEL_GROUP, type EngineVariantSelection } from "../engine-variant/EngineVariant";

/* What a profile actually does to a generation. This logic used to live inside the feature test
file, which meant three test sections asserted on functions defined thirty lines above them and
told you nothing about the shipped engine. */

function hasSharedValue(firstValues: string[], secondValues: string[]): boolean {
    return firstValues.some((value) => secondValues.includes(value));
}

export function doesProfileAllowPattern(
    profile: EngineGenerationProfile,
    pattern: EnginePattern
): boolean {
    if (!pattern.getIsEnabled()) {
        return false;
    }

    if (profile.getBlockedConstructionTypes().includes(pattern.getConstructionType())) {
        return false;
    }

    if (hasSharedValue(profile.getBlockedPatternTags(), pattern.getTags())) {
        return false;
    }

    if (hasSharedValue(profile.getBlockedNaturalnessTags(), pattern.getNaturalnessTags())) {
        return false;
    }

    /* An empty preference list is not a rejection: a profile that names no preferred patterns is
    saying it does not narrow them, rather than that it wants none. */
    const hasPatternPreference =
        profile.getPreferredPatternTags().length > 0 ||
        profile.getPreferredConstructionTypes().length > 0 ||
        profile.getPreferredNaturalnessTags().length > 0;

    if (!hasPatternPreference) {
        return true;
    }

    return hasSharedValue(profile.getPreferredPatternTags(), pattern.getTags()) ||
        profile.getPreferredConstructionTypes().includes(pattern.getConstructionType()) ||
        hasSharedValue(profile.getPreferredNaturalnessTags(), pattern.getNaturalnessTags());
}

/* The register is applied here as well as the profile's own blocks, because a rolled speech
level is a filter on vocabulary just as much as it is a choice of ending. Each morpheme states
which levels it suits, so 저 covers polite and formal while 나 covers only casual, and the vast
neutral majority — 커피 is 커피 however politely you ask — declares nothing and suits all. */
export function doesProfileAllowMorpheme(
    profile: EngineGenerationProfile,
    morpheme: EngineMorpheme,
    activeRegister: EngineMorphemeFormality | null
): boolean {
    if (morpheme.getFormalities().some((formality) =>
        profile.getBlockedFormalities().includes(formality)
    )) {
        return false;
    }

    if (profile.getBlockedCategories().includes(morpheme.getCategory())) {
        return false;
    }

    if (hasSharedValue(profile.getBlockedTags(), morpheme.getTags())) {
        return false;
    }

    if (hasSharedValue(profile.getBlockedNaturalnessTags(), morpheme.getNaturalnessTags())) {
        return false;
    }

    if (activeRegister === null) {
        return true;
    }

    return morpheme.suitsFormality(activeRegister);
}

/* Picks one value per axis for a sentence. This is the only random step that the rest of a
generation reads: the pronoun filter and the verb's ending both consult the same result, so they
cannot disagree about how polite or how past the sentence is. */
export function rollVariants(
    profile: EngineGenerationProfile | null,
    pickRandom: <ItemType>(items: ItemType[]) => ItemType | null
): EngineVariantSelection {
    if (profile === null) {
        return {};
    }

    const selection: EngineVariantSelection = {};

    for (const [group, values] of Object.entries(profile.getVariants())) {
        const value = pickRandom(values);

        /* A group offering nothing is a group the profile does not constrain. */
        if (value !== null) {
            selection[group] = value;
        }
    }

    return selection;
}

export function getSelectedSpeechLevel(
    selection: EngineVariantSelection
): EngineMorphemeFormality | null {
    return (selection[SPEECH_LEVEL_GROUP] as EngineMorphemeFormality | undefined) ?? null;
}
