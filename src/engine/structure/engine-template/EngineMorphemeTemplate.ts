import type { EngineMorphemeCategory } from "../engine-morpheme/EngineMorphemeCategory";
import type { EngineMorphemeFormality } from "../engine-morpheme/EngineMorphemeFormality";

export class EngineMorphemeTemplate {

    private category: EngineMorphemeCategory;
    private defaultFormalities: EngineMorphemeFormality[];
    private defaultIsEnabled: boolean;
    private defaultNaturalnessTags: string[];
    private defaultTags: string[];
    private id: string;
    private isEnabled: boolean;
    private notes: string;
    private requiredFields: string[];
    private suggestedSlotRoles: string[];

    constructor(
        id: string,
        category: EngineMorphemeCategory,
        defaultTags: string[],
        defaultNaturalnessTags: string[],
        defaultFormalities: EngineMorphemeFormality[],
        defaultIsEnabled: boolean,
        suggestedSlotRoles: string[],
        requiredFields: string[],
        isEnabled: boolean,
        notes: string
    ) {
        this.id = id;
        this.category = category;
        this.defaultTags = defaultTags;
        this.defaultNaturalnessTags = defaultNaturalnessTags;
        this.defaultFormalities = defaultFormalities;
        this.defaultIsEnabled = defaultIsEnabled;
        this.suggestedSlotRoles = suggestedSlotRoles;
        this.requiredFields = requiredFields;
        this.isEnabled = isEnabled;
        this.notes = notes;
    }

    public getCategory(): EngineMorphemeCategory {
        return this.category;
    }

    public setCategory(category: EngineMorphemeCategory): void {
        this.category = category;
    }

    public getDefaultFormalities(): EngineMorphemeFormality[] {
        return this.defaultFormalities;
    }

    public setDefaultFormalities(defaultFormalities: EngineMorphemeFormality[]): void {
        this.defaultFormalities = defaultFormalities;
    }

    public getDefaultIsEnabled(): boolean {
        return this.defaultIsEnabled;
    }

    public setDefaultIsEnabled(defaultIsEnabled: boolean): void {
        this.defaultIsEnabled = defaultIsEnabled;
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

    public getRequiredFields(): string[] {
        return this.requiredFields;
    }

    public setRequiredFields(requiredFields: string[]): void {
        this.requiredFields = requiredFields;
    }

    public getSuggestedSlotRoles(): string[] {
        return this.suggestedSlotRoles;
    }

    public setSuggestedSlotRoles(suggestedSlotRoles: string[]): void {
        this.suggestedSlotRoles = suggestedSlotRoles;
    }
}
