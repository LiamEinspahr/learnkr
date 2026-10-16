import { EngineStructure } from "../../structure/EngineStructure";
import { EngineOutput } from "../../structure/engine-output/EngineOutput";
import { buildOutputSlotDetails } from "../../structure/engine-output/EngineOutputSlotDetail";
import { EngineMorpheme } from "../../structure/engine-morpheme/EngineMorpheme";
import { EnginePattern } from "../../structure/engine-pattern/EnginePattern";
import type { EngineAlterationDefinition } from "../../structure/engine-alteration-definition/EngineAlterationDefinition";
import { EngineOrchestrator } from "../engine-orchestrator/EngineOrchestrator";
import { EngineRenderer } from "../engine-renderer/EngineRenderer";
import { EngineGenerationProfile } from "../../structure/engine-generation-profile/EngineGenerationProfile";
import {
    doesProfileAllowPattern,
    rollVariants,
} from "../../structure/engine-generation-profile/EngineGenerationProfileFilter";
import {
    SPEECH_LEVEL_GROUP,
    TENSE_GROUP,
    type EngineVariantOptions,
    type EngineVariantSelection,
} from "../../structure/engine-variant/EngineVariant";

/* For callers that need more than a fresh random sentence. */
export type EngineGenerationOptions = {
    /* Values forced on variant groups, e.g. { tense: "past" }. The rest are rolled as usual. */
    pinnedVariants?: EngineVariantSelection;
    /* Replaces Math.random for this generation, so the same seed gives the same sentence. */
    random?: () => number;
};

/* The axes a generation rolls when no profile was chosen. Only these two: every pattern
enumerates its endings across them, whereas construction and honorific are baked into each
pattern and rolling them would switch off the construction a pattern exists to drill. */
const GROUPS_ROLLED_WITHOUT_PROFILE = [SPEECH_LEVEL_GROUP, TENSE_GROUP];

export class EngineGenerator {

    private id: string;
    private notes: string;
    private orchestrator: EngineOrchestrator;
    private random: () => number = Math.random;
    private renderer: EngineRenderer;

    constructor(
        id: string,
        notes: string,
        orchestrator = new EngineOrchestrator(
            "defaultOrchestrator",
            "Default orchestrator for engine generation."
        ),
        renderer = new EngineRenderer(
            "defaultRenderer",
            "Default renderer for engine generation."
        )
    ) {
        this.id = id;
        this.notes = notes;
        this.orchestrator = orchestrator;
        this.renderer = renderer;
    }

    public getId(): string {
        return this.id;
    }

    public setId(id: string): void {
        this.id = id;
    }

    public getNotes(): string {
        return this.notes;
    }

    public setNotes(notes: string): void {
        this.notes = notes;
    }

    public generateFromStructure(
        structure: EngineStructure,
        alterationDefinitions?: EngineAlterationDefinition[],
        activeProfileId?: string
    ): EngineOutput | null {
        if (!structure.getIsEnabled()) {
            return null;
        }

        const activeProfile = this.findActiveProfile(structure, activeProfileId);
        const pattern = this.pickRandomEnabledPattern(structure.getPatterns(), activeProfile);

        if (pattern === null) {
            return null;
        }

        return this.generateFromPattern(
            pattern,
            structure.getMorphemes(),
            alterationDefinitions,
            {},
            activeProfile
        );
    }

    /* lockedSlotMorphemeIds pins individual slots to the morpheme they already resolved to,
    so regenerating varies only the slots left unlocked. It is offered here rather than on
    generateFromStructure because slot ids are meaningful only within a known pattern. */
    public generateFromPatternId(
        structure: EngineStructure,
        patternId: string,
        alterationDefinitions?: EngineAlterationDefinition[],
        lockedSlotMorphemeIds: Record<string, string> = {},
        activeProfileId?: string,
        options: EngineGenerationOptions = {}
    ): EngineOutput | null {
        if (!structure.getIsEnabled()) {
            return null;
        }

        const pattern = structure.getPatterns().find((item) =>
            item.getId() === patternId && item.getIsEnabled()
        ) ?? null;

        if (pattern === null) {
            return null;
        }

        /* The random source is swapped for this one generation and always put back, so a seeded
        call can never leak its sequence into the next unseeded one. */
        const random = options.random ?? Math.random;

        this.random = random;
        this.orchestrator.setRandom(random);

        try {
            return this.generateFromPattern(
                pattern,
                structure.getMorphemes(),
                alterationDefinitions,
                lockedSlotMorphemeIds,
                this.findActiveProfile(structure, activeProfileId),
                options.pinnedVariants ?? {}
            );
        } finally {
            this.random = Math.random;
            this.orchestrator.setRandom(Math.random);
        }
    }

    private generateFromPattern(
        pattern: EnginePattern,
        morphemes: EngineMorpheme[],
        alterationDefinitions?: EngineAlterationDefinition[],
        lockedSlotMorphemeIds: Record<string, string> = {},
        activeProfile: EngineGenerationProfile | null = null,
        pinnedVariants: EngineVariantSelection = {}
    ): EngineOutput {
        /* Rolled once, here, before anything resolves. Every consequence of the roll — which
        pronoun is admitted, which ending the verb takes, which English template is rendered —
        reads this one selection, so they cannot contradict each other the way 저는 … 해 would.
        Pinned values replace the roll for their groups only. */
        const activeVariants = { ...rollVariants(activeProfile, this.pickRandomFrom), ...pinnedVariants };

        const resolvedPattern = this.orchestrator.resolvePattern(
            pattern,
            morphemes,
            alterationDefinitions,
            lockedSlotMorphemeIds,
            activeProfile,
            activeVariants
        );

        const renderedPattern = this.renderer.renderPattern(
            pattern.getKoreanTemplate(),
            pattern.getEnglishTemplateForVariants(resolvedPattern.activeVariants),
            resolvedPattern.koreanSlotValues,
            resolvedPattern.englishSlotValues
        );

        return new EngineOutput(
            crypto.randomUUID(),
            renderedPattern.korean,
            renderedPattern.english,
            pattern.getId(),
            resolvedPattern.resolvedSlotMorphemeIds,
            /* Read off the altered slots, so a slot's recorded text is the text that reached the
            sentence rather than the morpheme it started as. */
            buildOutputSlotDetails(resolvedPattern.resolvedSlots),
            resolvedPattern.activeVariants,
            resolvedPattern.isComplete,
            "Generated from engine pattern."
        );
    }

    /* Without a profile nothing used to be rolled, which admitted 저 and 나 alike while every
    verb took whichever ending its slot listed first, so 저는 김밥을 먹고 싶어 came out about half
    the time. Now the structure's own variant groups stand in for a profile: speech level and
    tense are rolled as mixedRegister would roll them, and nothing else is narrowed, so the
    pattern pool is untouched. A structure declaring neither group still gets null, which keeps
    the old behaviour for configs that predate variant groups. */
    private findActiveProfile(
        structure: EngineStructure,
        activeProfileId?: string
    ): EngineGenerationProfile | null {
        const chosenProfile = activeProfileId === undefined
            ? undefined
            : structure.getGenerationProfiles().find((profile) =>
                profile.getId() === activeProfileId && profile.getIsEnabled()
            );

        return chosenProfile ?? this.buildProfileFromVariantGroups(structure.getVariantGroups());
    }

    private buildProfileFromVariantGroups(
        variantGroups: EngineVariantOptions
    ): EngineGenerationProfile | null {
        const variants: EngineVariantOptions = {};

        for (const group of GROUPS_ROLLED_WITHOUT_PROFILE) {
            const values = variantGroups[group] ?? [];

            if (values.length > 0) {
                variants[group] = [...values];
            }
        }

        if (Object.keys(variants).length === 0) {
            return null;
        }

        return new EngineGenerationProfile({
            id: "noProfile",
            notes: "Stands in when no profile is chosen: rolls speech level and tense only.",
            variants,
        });
    }

    /* A profile narrows the pattern pool as well as the morpheme pool. Narrowing it to nothing
    falls back to the unfiltered set rather than refusing to generate, since an over-tight
    profile should produce a less apt sentence, not no sentence. */
    private pickRandomEnabledPattern(
        patterns: EnginePattern[],
        activeProfile: EngineGenerationProfile | null = null
    ): EnginePattern | null {
        const enabledPatterns = patterns.filter((pattern) => pattern.getIsEnabled());

        if (activeProfile === null) {
            return this.pickRandomFrom(enabledPatterns);
        }

        const allowedPatterns = enabledPatterns.filter((pattern) =>
            doesProfileAllowPattern(activeProfile, pattern)
        );

        return this.pickRandomFrom(
            allowedPatterns.length > 0 ? allowedPatterns : enabledPatterns
        );
    }

    private pickRandomFrom = <ItemType,>(items: ItemType[]): ItemType | null => {
        return items[Math.floor(this.random() * items.length)] ?? null;
    };
}
