import { EngineGenerator } from "../../../engine/cycle/engine-generator/EngineGenerator";
import type { EngineAlterationDefinition } from "../../../engine/structure/engine-alteration-definition/EngineAlterationDefinition";
import type { EngineOutput } from "../../../engine/structure/engine-output/EngineOutput";
import type { EngineStructure } from "../../../engine/structure/EngineStructure";
import type { EngineVariantSelection } from "../../../engine/structure/engine-variant/EngineVariant";
import { ENGINE_FIELD_IDS } from "../../defaults/BuiltInFlashcardDefaults";
import type { FlashcardCard } from "../../structure/FlashcardCard";
import type { FlashcardNote } from "../../structure/FlashcardNote";
import type { FlashcardNotetype, FlashcardTemplate } from "../../structure/FlashcardNotetype";
import type { FlashcardEngineReviewSnapshot } from "../../structure/FlashcardReviewLogEntry";
import { getSeededFraction } from "../fsrs/SeededRandom";
import { getFieldsByName, getTemplateForCard } from "../template/CardGeneration";
import { escapeHtml } from "../template/TemplateRenderer";
import { describeEngineCardAvailability, getEngineCardAvailability, isEngineCardAvailable } from "./EngineCardAvailability";

/* Engine cards at review time: the note's instructions plus the card type's fixed variations go
to the sentence engine, and what comes back fills the generated fields before the ordinary
renderer draws the card. Nothing generated is stored — the next showing gets a new sentence. */

/* What generation needs from the Engine page: its structure and alteration rules, loaded once per
visit (services/engineService.ts, loadEngineRuntime). */
export type EngineRuntime = {
    alterationDefinitions: EngineAlterationDefinition[];
    structure: EngineStructure;
};

/* Filled by the engine; never typed in or stored. */
export const GENERATED_ENGINE_FIELD_IDS: ReadonlySet<string> = new Set([
    ENGINE_FIELD_IDS.korean,
    ENGINE_FIELD_IDS.english,
    ENGINE_FIELD_IDS.pattern,
    ENGINE_FIELD_IDS.variants,
]);

export function isGeneratedEngineField(notetype: FlashcardNotetype, fieldId: string): boolean {
    return notetype.kind === "engine" && GENERATED_ENGINE_FIELD_IDS.has(fieldId);
}

/* A small seeded generator (mulberry32). The seed names one showing of one card, so the
question and the answer, drawn separately, get the same sentence. */
export function createSeededRandom(seed: string): () => number {
    let state = Math.floor(getSeededFraction(seed) * 4294967296) >>> 0;

    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let mixed = state;

        mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
        mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);

        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
}

/* The variant groups a pattern actually responds to. A pattern with past tense built in has no
tense to swap, so fixing its tense would change nothing — and labelling the card "future" would
be a lie. Rather than re-deriving the engine's rules (endings tagged by group, words filtered by
speech level, English that changes by tense), the engine is asked: the pattern is generated with
each value of a group under the same seeds, and a group whose values ever give different sentences
is one the pattern responds to. A few dozen generations, cached per pattern per loaded config. */
const PROBE_SEEDS = 6;
const responsiveGroupsCache = new WeakMap<EngineRuntime, Map<string, Set<string>>>();

export function getPatternVariantGroups(runtime: EngineRuntime, patternId: string): Set<string> {
    let byPattern = responsiveGroupsCache.get(runtime);

    if (!byPattern) {
        byPattern = new Map();
        responsiveGroupsCache.set(runtime, byPattern);
    }

    const cached = byPattern.get(patternId);

    if (cached) {
        return cached;
    }

    const groups = new Set<string>();

    for (const [group, values] of Object.entries(runtime.structure.getVariantGroups())) {
        if (values.length < 2) {
            continue;
        }

        for (let seed = 0; seed < PROBE_SEEDS && !groups.has(group); seed += 1) {
            const sentences = new Set(values.map((value) => {
                const output = generator.generateFromPatternId(runtime.structure, patternId, runtime.alterationDefinitions, {}, undefined, {
                    pinnedVariants: { [group]: value },
                    random: createSeededRandom(`probe:${patternId}:${seed}`),
                });

                return output ? `${output.getKorean()}|${output.getEnglish()}` : "";
            }));

            if (sentences.size > 1) {
                groups.add(group);
            }
        }
    }

    byPattern.set(patternId, groups);

    return groups;
}

function keepGroups(selection: EngineVariantSelection, groups: Set<string>): EngineVariantSelection {
    return Object.fromEntries(Object.entries(selection).filter(([group]) => groups.has(group)));
}

/* The variations a card holds fixed: the note's, with the card type's on top. */
export function getPinnedVariants(note: FlashcardNote, template: FlashcardTemplate | null): EngineVariantSelection {
    return { ...(note.engineInstructions?.pinnedVariants ?? {}), ...(template?.engineVariants ?? {}) };
}

/* "polite · past", in the structure's group order. */
export function describeVariants(selection: EngineVariantSelection): string {
    return Object.values(selection).filter(Boolean).join(" · ");
}

export type EngineCardContent =
    | { fieldsByName: Record<string, string>; output: EngineOutput; status: "generated" }
    | { message: string; status: "unavailable" };

const generator = new EngineGenerator("flashcards", "Generates sentences for engine flashcards.");

export function generateEngineCardContent(input: {
    card: FlashcardCard;
    note: FlashcardNote;
    notetype: FlashcardNotetype;
    runtime: EngineRuntime;
    seed: string;
}): EngineCardContent {
    const { note, notetype, runtime } = input;
    const template = getTemplateForCard(notetype, input.card);
    const availability = getEngineCardAvailability(note, template, runtime.structure);

    if (!isEngineCardAvailable(availability) || !note.engineInstructions) {
        return { message: describeEngineCardAvailability(availability), status: "unavailable" };
    }

    /* Fixed variations the pattern does not respond to are dropped rather than passed on, so a
    card type fixing "present" still works for notes whose pattern has its tense built in. */
    const responsive = getPatternVariantGroups(runtime, note.engineInstructions.patternId);
    const output = generator.generateFromPatternId(
        runtime.structure,
        note.engineInstructions.patternId,
        runtime.alterationDefinitions,
        {},
        note.engineInstructions.generationProfileId ?? undefined,
        { pinnedVariants: keepGroups(getPinnedVariants(note, template), responsive), random: createSeededRandom(input.seed) }
    );

    if (!output) {
        return { message: "The sentence engine could not generate a sentence for this pattern.", status: "unavailable" };
    }

    const fieldsByName = getFieldsByName(notetype, note);
    const generated: Record<string, string> = {
        [ENGINE_FIELD_IDS.english]: escapeHtml(output.getEnglish()),
        [ENGINE_FIELD_IDS.korean]: escapeHtml(output.getKorean()),
        [ENGINE_FIELD_IDS.pattern]: escapeHtml(output.getPatternId()),
        /* Only what shaped this sentence; a rolled group the pattern ignores did not. */
        [ENGINE_FIELD_IDS.variants]: escapeHtml(describeVariants(keepGroups(output.getActiveVariants(), responsive))),
    };

    for (const field of notetype.fields) {
        if (field.id in generated) {
            fieldsByName[field.name] = generated[field.id];
        }
    }

    return { fieldsByName, output, status: "generated" };
}

/* What goes in the review log for one showing. The sentence is generated fresh each time and
never stored anywhere else, so without this the history would record that a card was answered
but not what it asked. Plain text, not the escaped HTML the card fields hold, and every rolled
variant, not only the ones shown on the card. Null for a card that is not an engine card or had
nothing to show. */
export function buildEngineReviewSnapshot(content: EngineCardContent | null): FlashcardEngineReviewSnapshot | null {
    if (content === null || content.status !== "generated") {
        return null;
    }

    return {
        activeVariants: { ...content.output.getActiveVariants() },
        english: content.output.getEnglish(),
        korean: content.output.getKorean(),
        patternId: content.output.getPatternId(),
    };
}

/* For the study queue: engine cards the engine cannot currently serve are held back (and counted
as needing attention); every other card is available. */
export function buildEngineAvailabilityCheck(input: {
    notesById: Map<string, FlashcardNote>;
    notetypesById: Map<string, FlashcardNotetype>;
    runtime: EngineRuntime | null;
}): (card: FlashcardCard) => boolean {
    return (card) => {
        const notetype = input.notetypesById.get(card.notetypeId);

        if (notetype?.kind !== "engine") {
            return true;
        }

        const note = input.notesById.get(card.noteId);

        if (!note || !input.runtime) {
            return false;
        }

        return isEngineCardAvailable(getEngineCardAvailability(note, getTemplateForCard(notetype, card), input.runtime.structure));
    };
}
