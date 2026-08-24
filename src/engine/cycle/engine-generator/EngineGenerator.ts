import { EngineStructure } from "../../structure/EngineStructure";
import { EngineOutput } from "../../structure/engine-output/EngineOutput";
import { EngineMorpheme } from "../../structure/engine-morpheme/EngineMorpheme";
import { EnginePattern } from "../../structure/engine-pattern/EnginePattern";
import type { EngineAlterationDefinition } from "../../structure/engine-alteration-definition/EngineAlterationDefinition";
import { EngineOrchestrator } from "../engine-orchestrator/EngineOrchestrator";
import { EngineRenderer } from "../engine-renderer/EngineRenderer";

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
        alterationDefinitions?: EngineAlterationDefinition[]
    ): EngineOutput | null {
        if (!structure.getIsEnabled()) {
            return null;
        }

        const pattern = this.pickRandomEnabledPattern(structure.getPatterns());

        if (pattern === null) {
            return null;
        }

        return this.generateFromPattern(
            pattern,
            structure.getMorphemes(),
            alterationDefinitions
        );
    }

    /* lockedSlotMorphemeIds pins individual slots to the morpheme they already resolved to,
    so regenerating varies only the slots left unlocked. It is offered here rather than on
    generateFromStructure because slot ids are meaningful only within a known pattern. */
    public generateFromPatternId(
        structure: EngineStructure,
        patternId: string,
        alterationDefinitions?: EngineAlterationDefinition[],
        lockedSlotMorphemeIds: Record<string, string> = {}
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
            lockedSlotMorphemeIds
        );
    }

    private generateFromPattern(
        pattern: EnginePattern,
        morphemes: EngineMorpheme[],
        alterationDefinitions?: EngineAlterationDefinition[],
        lockedSlotMorphemeIds: Record<string, string> = {}
    ): EngineOutput {
        const resolvedPattern = this.orchestrator.resolvePattern(
            pattern,
            morphemes,
            alterationDefinitions,
            lockedSlotMorphemeIds
        );

        const renderedPattern = this.renderer.renderPattern(
            pattern.getKoreanTemplate(),
            pattern.getEnglishTemplate(),
            resolvedPattern.koreanSlotValues,
            resolvedPattern.englishSlotValues
        );

        return new EngineOutput(
            crypto.randomUUID(),
            renderedPattern.korean,
            renderedPattern.english,
            pattern.getId(),
            resolvedPattern.resolvedSlotMorphemeIds,
            resolvedPattern.isComplete,
            "Generated from engine pattern."
        );
    }

    private pickRandomEnabledPattern(
        patterns: EnginePattern[]
    ): EnginePattern | null {
        const enabledPatterns = patterns.filter((pattern) => pattern.getIsEnabled());

        return enabledPatterns[Math.floor(Math.random() * enabledPatterns.length)] ?? null;
    }
}
