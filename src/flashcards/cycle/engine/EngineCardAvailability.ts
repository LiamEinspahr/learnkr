import type { EngineStructure } from "../../../engine/structure/EngineStructure";
import type { FlashcardNote } from "../../structure/FlashcardNote";
import type { FlashcardTemplate } from "../../structure/FlashcardNotetype";

/* Whether the engine can currently serve an engine card — the "clear state" for cards whose
content depends on an engine config that may have changed since the card was made.

This is derived every time, never stored on the card. The engine config is edited freely on the
engine page; a stored status would be stale the moment a pattern was renamed, and there is no
server to sweep cards when that happens (the same reasoning that keeps needsReview off vocabulary
words). Reading it live means fixing the pattern fixes the card, with nothing to repair.

An unavailable card is held out of study but its schedule is left exactly as it was. When it
becomes available again it is simply overdue, and FSRS already accounts for an overdue card
through the elapsed time — no special recovery is needed. */
export type EngineCardAvailability =
    | { status: "available" }
    | { status: "engineDisabled" }
    | { status: "missingInstructions" }
    | { status: "patternMissing"; patternId: string }
    | { status: "patternDisabled"; patternId: string }
    | { status: "profileMissing"; generationProfileId: string }
    | { status: "profileDisabled"; generationProfileId: string }
    | { status: "variantGroupMissing"; group: string }
    | { status: "variantValueMissing"; group: string; value: string };

export function getEngineCardAvailability(
    note: FlashcardNote,
    template: FlashcardTemplate | null,
    structure: EngineStructure
): EngineCardAvailability {
    const instructions = note.engineInstructions;

    if (instructions === null) {
        return { status: "missingInstructions" };
    }

    if (!structure.getIsEnabled()) {
        return { status: "engineDisabled" };
    }

    const pattern = structure.getPatterns().find((candidate) => candidate.getId() === instructions.patternId);

    if (!pattern) {
        return { status: "patternMissing", patternId: instructions.patternId };
    }

    if (!pattern.getIsEnabled()) {
        return { status: "patternDisabled", patternId: instructions.patternId };
    }

    if (instructions.generationProfileId !== null) {
        const profile = structure
            .getGenerationProfiles()
            .find((candidate) => candidate.getId() === instructions.generationProfileId);

        if (!profile) {
            return { status: "profileMissing", generationProfileId: instructions.generationProfileId };
        }

        if (!profile.getIsEnabled()) {
            return { status: "profileDisabled", generationProfileId: instructions.generationProfileId };
        }
    }

    /* Pinned values are checked against the axes the structure currently offers. A note pinned
    to { tense: "future" } after "future" was removed would otherwise generate with the pin
    silently ignored — a card quietly testing something other than what it says. */
    const pinnedVariants = { ...instructions.pinnedVariants, ...(template?.engineVariants ?? {}) };
    const variantGroups = structure.getVariantGroups();

    for (const [group, value] of Object.entries(pinnedVariants)) {
        const values = variantGroups[group];

        if (!values) {
            return { status: "variantGroupMissing", group };
        }

        if (!values.includes(value)) {
            return { status: "variantValueMissing", group, value };
        }
    }

    return { status: "available" };
}

export function isEngineCardAvailable(availability: EngineCardAvailability): boolean {
    return availability.status === "available";
}

/* Sentence-case text for the card browser and the review screen's "needs attention" list. */
export function describeEngineCardAvailability(availability: EngineCardAvailability): string {
    switch (availability.status) {
        case "available":
            return "Ready.";
        case "engineDisabled":
            return "The sentence engine is disabled.";
        case "missingInstructions":
            return "This engine note has no pattern selected.";
        case "patternMissing":
            return `Pattern "${availability.patternId}" no longer exists.`;
        case "patternDisabled":
            return `Pattern "${availability.patternId}" is disabled.`;
        case "profileMissing":
            return `Generation profile "${availability.generationProfileId}" no longer exists.`;
        case "profileDisabled":
            return `Generation profile "${availability.generationProfileId}" is disabled.`;
        case "variantGroupMissing":
            return `Variant group "${availability.group}" no longer exists.`;
        case "variantValueMissing":
            return `"${availability.value}" is no longer a value of the "${availability.group}" variant group.`;
    }
}
