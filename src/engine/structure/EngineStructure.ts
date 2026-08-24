import { EngineMorpheme } from "./engine-morpheme/EngineMorpheme";
import { EnginePattern } from "./engine-pattern/EnginePattern";
import { EngineRegisterProfile } from "./engine-register-profile/EngineRegisterProfile";
import { EngineSemanticFrame } from "./engine-semantic-frame/EngineSemanticFrame";
import { EngineVariationControl } from "./engine-variation-control/EngineVariationControl";
import { EngineAlterationTemplate } from "./engine-template/EngineAlterationTemplate";
import { EngineConstructionTemplate } from "./engine-template/EngineConstructionTemplate";
import { EngineMorphemeTemplate } from "./engine-template/EngineMorphemeTemplate";
import { EnginePatternTemplate } from "./engine-template/EnginePatternTemplate";

/* A structure always carries exactly one variation control, so practice settings have a home
even before anything has been saved. */
export function createDefaultVariationControl(): EngineVariationControl {
    return new EngineVariationControl(
        "practiceVariationControl",
        "off",
        [],
        true,
        "Practice-time hide mode and kept slots."
    );
}

export class EngineStructure {

    private alterationTemplates: EngineAlterationTemplate[];
    private constructionTemplates: EngineConstructionTemplate[];
    private id: string;
    private isEnabled: boolean;
    private morphemes: EngineMorpheme[];
    private morphemeTemplates: EngineMorphemeTemplate[];
    private naturalnessTags: string[];
    private notes: string;
    private patterns: EnginePattern[];
    private patternTemplates: EnginePatternTemplate[];
    private registerProfiles: EngineRegisterProfile[];
    private semanticFrames: EngineSemanticFrame[];
    private variationControl: EngineVariationControl;

    constructor(
        id: string,
        morphemes: EngineMorpheme[],
        patterns: EnginePattern[],
        isEnabled: boolean,
        notes: string,
        semanticFrames: EngineSemanticFrame[] = [],
        registerProfiles: EngineRegisterProfile[] = [],
        naturalnessTags: string[] = [],
        variationControl: EngineVariationControl = createDefaultVariationControl(),
        morphemeTemplates: EngineMorphemeTemplate[] = [],
        patternTemplates: EnginePatternTemplate[] = [],
        alterationTemplates: EngineAlterationTemplate[] = [],
        constructionTemplates: EngineConstructionTemplate[] = []
    ) {
        this.id = id;
        this.morphemes = morphemes;
        this.patterns = patterns;
        this.isEnabled = isEnabled;
        this.notes = notes;
        this.semanticFrames = semanticFrames;
        this.registerProfiles = registerProfiles;
        this.naturalnessTags = naturalnessTags;
        this.variationControl = variationControl;
        this.morphemeTemplates = morphemeTemplates;
        this.patternTemplates = patternTemplates;
        this.alterationTemplates = alterationTemplates;
        this.constructionTemplates = constructionTemplates;
    }

    public getAlterationTemplates(): EngineAlterationTemplate[] {
        return this.alterationTemplates;
    }

    public setAlterationTemplates(alterationTemplates: EngineAlterationTemplate[]): void {
        this.alterationTemplates = alterationTemplates;
    }

    public getConstructionTemplates(): EngineConstructionTemplate[] {
        return this.constructionTemplates;
    }

    public setConstructionTemplates(constructionTemplates: EngineConstructionTemplate[]): void {
        this.constructionTemplates = constructionTemplates;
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

    public getMorphemeTemplates(): EngineMorphemeTemplate[] {
        return this.morphemeTemplates;
    }

    public setMorphemeTemplates(morphemeTemplates: EngineMorphemeTemplate[]): void {
        this.morphemeTemplates = morphemeTemplates;
    }

    public getNaturalnessTags(): string[] {
        return this.naturalnessTags;
    }

    public setNaturalnessTags(naturalnessTags: string[]): void {
        this.naturalnessTags = naturalnessTags;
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

    public getPatternTemplates(): EnginePatternTemplate[] {
        return this.patternTemplates;
    }

    public setPatternTemplates(patternTemplates: EnginePatternTemplate[]): void {
        this.patternTemplates = patternTemplates;
    }

    public getRegisterProfiles(): EngineRegisterProfile[] {
        return this.registerProfiles;
    }

    public setRegisterProfiles(registerProfiles: EngineRegisterProfile[]): void {
        this.registerProfiles = registerProfiles;
    }

    public getSemanticFrames(): EngineSemanticFrame[] {
        return this.semanticFrames;
    }

    public setSemanticFrames(semanticFrames: EngineSemanticFrame[]): void {
        this.semanticFrames = semanticFrames;
    }

    public getVariationControl(): EngineVariationControl {
        return this.variationControl;
    }

    public setVariationControl(variationControl: EngineVariationControl): void {
        this.variationControl = variationControl;
    }
}
