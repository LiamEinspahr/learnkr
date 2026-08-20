import { EngineStructure } from "../../structure/EngineStructure";
import { EngineOutput } from "../../structure/engine-output/EngineOutput";
import { EnginePattern } from "../../structure/engine-pattern/EnginePattern";
import type { EngineAlterationDefinition } from "../../structure/engine-alteration-definition/EngineAlterationDefinition";
import { EngineOrchestrator } from "../engine-orchestrator/EngineOrchestrator";

export class EngineGenerator {

    private id: string;
    private notes: string;
    private orchestrator: EngineOrchestrator;

    constructor(
        id: string,
        notes: string,
        orchestrator = new EngineOrchestrator(
            "defaultOrchestrator",
            "Default orchestrator for engine generation."
        )
    ) {
        this.id = id;
        this.notes = notes;
        this.orchestrator = orchestrator;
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

        return this.orchestrator.resolvePattern(
            pattern,
            structure.getMorphemes(),
            alterationDefinitions
        );
    }

    public generateFromPatternId(
        structure: EngineStructure,
        patternId: string,
        alterationDefinitions?: EngineAlterationDefinition[]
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

        return this.orchestrator.resolvePattern(
            pattern,
            structure.getMorphemes(),
            alterationDefinitions
        );
    }

    private pickRandomEnabledPattern(
        patterns: EnginePattern[]
    ): EnginePattern | null {
        const enabledPatterns = patterns.filter((pattern) => pattern.getIsEnabled());

        return enabledPatterns[Math.floor(Math.random() * enabledPatterns.length)] ?? null;
    }
}
