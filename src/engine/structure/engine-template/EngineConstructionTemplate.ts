import type { EngineConstructionType } from "../engine-pattern/EngineConstructionType";

export class EngineConstructionTemplate {

    private alterationTemplateIds: string[];
    private constructionType: EngineConstructionType;
    private defaultNaturalnessTags: string[];
    private defaultPatternTags: string[];
    private id: string;
    private isEnabled: boolean;
    private morphemeTemplateIds: string[];
    private notes: string;
    private patternTemplateIds: string[];
    private preferredRegisterProfileIds: string[];
    private preferredSemanticFrameIds: string[];
    private requiredSlotRoles: string[];

    constructor(
        id: string,
        constructionType: EngineConstructionType,
        patternTemplateIds: string[],
        alterationTemplateIds: string[],
        morphemeTemplateIds: string[],
        requiredSlotRoles: string[],
        defaultPatternTags: string[],
        defaultNaturalnessTags: string[],
        preferredSemanticFrameIds: string[],
        preferredRegisterProfileIds: string[],
        isEnabled: boolean,
        notes: string
    ) {
        this.id = id;
        this.constructionType = constructionType;
        this.patternTemplateIds = patternTemplateIds;
        this.alterationTemplateIds = alterationTemplateIds;
        this.morphemeTemplateIds = morphemeTemplateIds;
        this.requiredSlotRoles = requiredSlotRoles;
        this.defaultPatternTags = defaultPatternTags;
        this.defaultNaturalnessTags = defaultNaturalnessTags;
        this.preferredSemanticFrameIds = preferredSemanticFrameIds;
        this.preferredRegisterProfileIds = preferredRegisterProfileIds;
        this.isEnabled = isEnabled;
        this.notes = notes;
    }

    public getAlterationTemplateIds(): string[] {
        return this.alterationTemplateIds;
    }

    public setAlterationTemplateIds(alterationTemplateIds: string[]): void {
        this.alterationTemplateIds = alterationTemplateIds;
    }

    public getConstructionType(): EngineConstructionType {
        return this.constructionType;
    }

    public setConstructionType(constructionType: EngineConstructionType): void {
        this.constructionType = constructionType;
    }

    public getDefaultNaturalnessTags(): string[] {
        return this.defaultNaturalnessTags;
    }

    public setDefaultNaturalnessTags(defaultNaturalnessTags: string[]): void {
        this.defaultNaturalnessTags = defaultNaturalnessTags;
    }

    public getDefaultPatternTags(): string[] {
        return this.defaultPatternTags;
    }

    public setDefaultPatternTags(defaultPatternTags: string[]): void {
        this.defaultPatternTags = defaultPatternTags;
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

    public getMorphemeTemplateIds(): string[] {
        return this.morphemeTemplateIds;
    }

    public setMorphemeTemplateIds(morphemeTemplateIds: string[]): void {
        this.morphemeTemplateIds = morphemeTemplateIds;
    }

    public getNotes(): string {
        return this.notes;
    }

    public setNotes(notes: string): void {
        this.notes = notes;
    }

    public getPatternTemplateIds(): string[] {
        return this.patternTemplateIds;
    }

    public setPatternTemplateIds(patternTemplateIds: string[]): void {
        this.patternTemplateIds = patternTemplateIds;
    }

    public getPreferredRegisterProfileIds(): string[] {
        return this.preferredRegisterProfileIds;
    }

    public setPreferredRegisterProfileIds(preferredRegisterProfileIds: string[]): void {
        this.preferredRegisterProfileIds = preferredRegisterProfileIds;
    }

    public getPreferredSemanticFrameIds(): string[] {
        return this.preferredSemanticFrameIds;
    }

    public setPreferredSemanticFrameIds(preferredSemanticFrameIds: string[]): void {
        this.preferredSemanticFrameIds = preferredSemanticFrameIds;
    }

    public getRequiredSlotRoles(): string[] {
        return this.requiredSlotRoles;
    }

    public setRequiredSlotRoles(requiredSlotRoles: string[]): void {
        this.requiredSlotRoles = requiredSlotRoles;
    }
}
