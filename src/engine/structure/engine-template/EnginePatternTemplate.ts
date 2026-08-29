import type { EngineConstructionType } from "../engine-pattern/EngineConstructionType";
import type { EngineSlotInput } from "../engine-slot/EngineSlotFields";

/* A template slot is the same field bag a real slot is built from, with everything but the id
optional so a template can specify only what it wants to prefill. */
export type EnginePatternTemplateSlot = EngineSlotInput;

export class EnginePatternTemplate {

    private blockedSemanticFrameIds: string[];
    private constructionType: EngineConstructionType;
    private defaultEnglishTemplate: string;
    private defaultEnglishTemplatesByVariant: Record<string, string>;
    private defaultKoreanTemplate: string;
    private defaultNaturalnessTags: string[];
    private defaultTags: string[];
    private id: string;
    private isEnabled: boolean;
    private notes: string;
    private preferredSemanticFrameIds: string[];
    private suggestedAlterationDefinitionIds: string[];
    private templateSlots: EnginePatternTemplateSlot[];

    constructor(
        id: string,
        constructionType: EngineConstructionType,
        defaultKoreanTemplate: string,
        defaultEnglishTemplate: string,
        templateSlots: EnginePatternTemplateSlot[],
        suggestedAlterationDefinitionIds: string[],
        defaultTags: string[],
        defaultNaturalnessTags: string[],
        preferredSemanticFrameIds: string[],
        blockedSemanticFrameIds: string[],
        isEnabled: boolean,
        notes: string,
        /* Per-variant English kept with the template, because a pattern that reads differently
        in past and present loses exactly that when it is saved and loaded back otherwise. */
        defaultEnglishTemplatesByVariant: Record<string, string> = {}
    ) {
        this.id = id;
        this.constructionType = constructionType;
        this.defaultKoreanTemplate = defaultKoreanTemplate;
        this.defaultEnglishTemplate = defaultEnglishTemplate;
        this.defaultEnglishTemplatesByVariant = defaultEnglishTemplatesByVariant;
        this.templateSlots = templateSlots;
        this.suggestedAlterationDefinitionIds = suggestedAlterationDefinitionIds;
        this.defaultTags = defaultTags;
        this.defaultNaturalnessTags = defaultNaturalnessTags;
        this.preferredSemanticFrameIds = preferredSemanticFrameIds;
        this.blockedSemanticFrameIds = blockedSemanticFrameIds;
        this.isEnabled = isEnabled;
        this.notes = notes;
    }

    public getBlockedSemanticFrameIds(): string[] {
        return this.blockedSemanticFrameIds;
    }

    public setBlockedSemanticFrameIds(blockedSemanticFrameIds: string[]): void {
        this.blockedSemanticFrameIds = blockedSemanticFrameIds;
    }

    public getConstructionType(): EngineConstructionType {
        return this.constructionType;
    }

    public setConstructionType(constructionType: EngineConstructionType): void {
        this.constructionType = constructionType;
    }

    public getDefaultEnglishTemplate(): string {
        return this.defaultEnglishTemplate;
    }

    public setDefaultEnglishTemplate(defaultEnglishTemplate: string): void {
        this.defaultEnglishTemplate = defaultEnglishTemplate;
    }

    public getDefaultEnglishTemplatesByVariant(): Record<string, string> {
        return this.defaultEnglishTemplatesByVariant;
    }

    public setDefaultEnglishTemplatesByVariant(defaultEnglishTemplatesByVariant: Record<string, string>): void {
        this.defaultEnglishTemplatesByVariant = defaultEnglishTemplatesByVariant;
    }

    public getDefaultKoreanTemplate(): string {
        return this.defaultKoreanTemplate;
    }

    public setDefaultKoreanTemplate(defaultKoreanTemplate: string): void {
        this.defaultKoreanTemplate = defaultKoreanTemplate;
    }

    public getDefaultNaturalnessTags(): string[] {
        return this.defaultNaturalnessTags;
    }

    public setDefaultNaturalnessTags(defaultNaturalnessTags: string[]): void {
        this.defaultNaturalnessTags = defaultNaturalnessTags;
    }

    public getDefaultTags(): string[] {
        return this.defaultTags;
    }

    public setDefaultTags(defaultTags: string[]): void {
        this.defaultTags = defaultTags;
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

    public getNotes(): string {
        return this.notes;
    }

    public setNotes(notes: string): void {
        this.notes = notes;
    }

    public getPreferredSemanticFrameIds(): string[] {
        return this.preferredSemanticFrameIds;
    }

    public setPreferredSemanticFrameIds(preferredSemanticFrameIds: string[]): void {
        this.preferredSemanticFrameIds = preferredSemanticFrameIds;
    }

    public getSuggestedAlterationDefinitionIds(): string[] {
        return this.suggestedAlterationDefinitionIds;
    }

    public setSuggestedAlterationDefinitionIds(suggestedAlterationDefinitionIds: string[]): void {
        this.suggestedAlterationDefinitionIds = suggestedAlterationDefinitionIds;
    }

    public getTemplateSlots(): EnginePatternTemplateSlot[] {
        return this.templateSlots;
    }

    public setTemplateSlots(templateSlots: EnginePatternTemplateSlot[]): void {
        this.templateSlots = templateSlots;
    }
}
