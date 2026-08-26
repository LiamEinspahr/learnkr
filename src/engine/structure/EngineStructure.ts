import { EngineMorpheme } from "./engine-morpheme/EngineMorpheme";
import { EnginePattern } from "./engine-pattern/EnginePattern";
import type { EngineVariantOptions } from "./engine-variant/EngineVariant";
import { EngineGenerationProfile } from "./engine-generation-profile/EngineGenerationProfile";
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
    /* One list where there were two. A profile filtering by topic and a profile filtering by
    speech level are the same kind of thing, so they stack rather than occupying fixed slots. */
    private generationProfiles: EngineGenerationProfile[];
    /* The axes a generation can roll, and the values each one admits. Held here rather than
    hardcoded in the editor so a new axis is data: honorification is independent of speech level,
    and the pair of named fields this replaced could not express a third one at all.

    A value under speechLevel is cast to EngineMorphemeFormality when morphemes are filtered, so
    that group's values must stay members of that union. No other group is cast anywhere. */
    private variantGroups: EngineVariantOptions;
    private variationControl: EngineVariationControl;

    constructor(
        id: string,
        morphemes: EngineMorpheme[],
        patterns: EnginePattern[],
        isEnabled: boolean,
        notes: string,
        generationProfiles: EngineGenerationProfile[] = [],
        naturalnessTags: string[] = [],
        variationControl: EngineVariationControl = createDefaultVariationControl(),
        morphemeTemplates: EngineMorphemeTemplate[] = [],
        patternTemplates: EnginePatternTemplate[] = [],
        alterationTemplates: EngineAlterationTemplate[] = [],
        constructionTemplates: EngineConstructionTemplate[] = [],
        variantGroups: EngineVariantOptions = {}
    ) {
        this.id = id;
        this.morphemes = morphemes;
        this.patterns = patterns;
        this.isEnabled = isEnabled;
        this.notes = notes;
        this.generationProfiles = generationProfiles;
        this.naturalnessTags = naturalnessTags;
        this.variationControl = variationControl;
        this.morphemeTemplates = morphemeTemplates;
        this.patternTemplates = patternTemplates;
        this.alterationTemplates = alterationTemplates;
        this.constructionTemplates = constructionTemplates;
        this.variantGroups = variantGroups;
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

    public getGenerationProfiles(): EngineGenerationProfile[] {
        return this.generationProfiles;
    }

    public setGenerationProfiles(generationProfiles: EngineGenerationProfile[]): void {
        this.generationProfiles = generationProfiles;
    }

    public getVariantGroups(): EngineVariantOptions {
        return this.variantGroups;
    }

    public setVariantGroups(variantGroups: EngineVariantOptions): void {
        this.variantGroups = variantGroups;
    }

    public getVariationControl(): EngineVariationControl {
        return this.variationControl;
    }

    public setVariationControl(variationControl: EngineVariationControl): void {
        this.variationControl = variationControl;
    }
}
