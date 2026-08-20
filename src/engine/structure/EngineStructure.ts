import { EngineMorpheme } from "./engine-morpheme/EngineMorpheme";
import { EnginePattern } from "./engine-pattern/EnginePattern";

export class EngineStructure {

    private id: string;
    private isEnabled: boolean;
    private morphemes: EngineMorpheme[];
    private notes: string;
    private patterns: EnginePattern[];

    constructor(
        id: string,
        morphemes: EngineMorpheme[],
        patterns: EnginePattern[],
        isEnabled: boolean,
        notes: string
    ) {
        this.id = id;
        this.morphemes = morphemes;
        this.patterns = patterns;
        this.isEnabled = isEnabled;
        this.notes = notes;
    }

    public getId(): string {
        return this.id;
    }

    public setId(id: string): void {
        this.id = id;
    }

    public getIsEnabled(): boolean {
        return this.isEnabled;
    }

    public setIsEnabled(isEnabled: boolean): void {
        this.isEnabled = isEnabled;
    }

    public getMorphemes(): EngineMorpheme[] {
        return this.morphemes;
    }

    public setMorphemes(morphemes: EngineMorpheme[]): void {
        this.morphemes = morphemes;
    }

    public getNotes(): string {
        return this.notes;
    }

    public setNotes(notes: string): void {
        this.notes = notes;
    }

    public getPatterns(): EnginePattern[] {
        return this.patterns;
    }

    public setPatterns(patterns: EnginePattern[]): void {
        this.patterns = patterns;
    }
}
