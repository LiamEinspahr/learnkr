import type { EngineConstructionType } from "../engine-pattern/EngineConstructionType";
import type { EngineNumberSystem } from "../engine-morpheme/EngineNumberSystem";
import type { EngineSlotKind } from "../engine-slot/EngineSlotKind";

export type EnginePatternTemplateSlot = {
    id: string;
    category: string;
    role: string;
    isRequired: boolean;
    allowedTags: string[];
    blockedTags: string[];
    chanceToInclude: number;
    linkedSlotId: string | null;
    fallbackMorphemeId: string | null;
    alterationDefinitionIds: string[];
    requiredNumberSystem?: EngineNumberSystem | null;
    minNumericValue?: number | null;
    maxNumericValue?: number | null;
    allowedMorphemeIds?: string[];
    requiresSlotId?: string | null;
    kind?: EngineSlotKind;
    literalKorean?: string;
    literalEnglish?: string;
    notes: string;
};

export class EnginePatternTemplate {

    private blockedSemanticFrameIds: string[];
    private constructionType: EngineConstructionType;
    private defaultEnglishTemplate: string;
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
        notes: string
    ) {
        this.id = id;
        this.constructionType = constructionType;
        this.defaultKoreanTemplate = defaultKoreanTemplate;
        this.defaultEnglishTemplate = defaultEnglishTemplate;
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
