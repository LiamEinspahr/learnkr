import { EngineStructure } from "../../structure/EngineStructure";
import { EngineOutput } from "../../structure/engine-output/EngineOutput";
import { buildOutputSlotDetails } from "../../structure/engine-output/EngineOutputSlotDetail";
import { EngineMorpheme } from "../../structure/engine-morpheme/EngineMorpheme";
import { EnginePattern } from "../../structure/engine-pattern/EnginePattern";
import type { EngineAlterationDefinition } from "../../structure/engine-alteration-definition/EngineAlterationDefinition";
import { EngineOrchestrator } from "../engine-orchestrator/EngineOrchestrator";
import { EngineRenderer } from "../engine-renderer/EngineRenderer";
import type { EngineGenerationProfile } from "../../structure/engine-generation-profile/EngineGenerationProfile";
import {
    doesProfileAllowPattern,
    rollVariants,
} from "../../structure/engine-generation-profile/EngineGenerationProfileFilter";

export class EngineGenerator {

    private id: string;
    private notes: string;
    private orchestrator: EngineOrchestrator;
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
        activeProfileId?: string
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

        return this.generateFromPattern(
            pattern,
            structure.getMorphemes(),
            alterationDefinitions,
            lockedSlotMorphemeIds,
            this.findActiveProfile(structure, activeProfileId)
        );
    }

    private generateFromPattern(
        pattern: EnginePattern,
        morphemes: EngineMorpheme[],
        alterationDefinitions?: EngineAlterationDefinition[],
        lockedSlotMorphemeIds: Record<string, string> = {},
        activeProfile: EngineGenerationProfile | null = null
    ): EngineOutput {
        /* Rolled once, here, before anything resolves. Every consequence of the roll — which
        pronoun is admitted, which ending the verb takes, which English template is rendered —
        reads this one selection, so they cannot contradict each other the way 저는 … 해 would. */
        const activeVariants = rollVariants(activeProfile, this.pickRandomFrom);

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

    private findActiveProfile(
        structure: EngineStructure,
        activeProfileId?: string
    ): EngineGenerationProfile | null {
        if (activeProfileId === undefined) {
            return null;
        }

        return structure.getGenerationProfiles().find((profile) =>
            profile.getId() === activeProfileId && profile.getIsEnabled()
        ) ?? null;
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
        return items[Math.floor(Math.random() * items.length)] ?? null;
    };
}
