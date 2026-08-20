
import type { EngineMorphemeCategory } from "../engine-morpheme/EngineMorphemeCategory";
import type { EngineConstructionType } from "../engine-pattern/EngineConstructionType";

export class EngineSemanticFrame {

    private blockedCategories: EngineMorphemeCategory[];
    private blockedConstructionTypes: EngineConstructionType[];
    private blockedPatternTags: string[];
    private blockedTags: string[];
    private id: string;
    private isEnabled: boolean;
    private notes: string;
    private preferredCategories: EngineMorphemeCategory[];
    private preferredConstructionTypes: EngineConstructionType[];
    private preferredPatternTags: string[];
    private preferredTags: string[];
    private weightBoost: number;

    constructor(
        id: string,
        preferredTags: string[],
        blockedTags: string[],
        preferredCategories: EngineMorphemeCategory[],
        blockedCategories: EngineMorphemeCategory[],
        preferredPatternTags: string[],
        blockedPatternTags: string[],
        preferredConstructionTypes: EngineConstructionType[],
        blockedConstructionTypes: EngineConstructionType[],
        weightBoost: number,
        isEnabled: boolean,
        notes: string
    ) {
        this.id = id;
        this.preferredTags = preferredTags;
        this.blockedTags = blockedTags;
        this.preferredCategories = preferredCategories;
        this.blockedCategories = blockedCategories;
        this.preferredPatternTags = preferredPatternTags;
        this.blockedPatternTags = blockedPatternTags;
        this.preferredConstructionTypes = preferredConstructionTypes;
        this.blockedConstructionTypes = blockedConstructionTypes;
        this.weightBoost = weightBoost;
        this.isEnabled = isEnabled;
        this.notes = notes;
    }

    public getBlockedCategories(): EngineMorphemeCategory[] {
        return this.blockedCategories;
    }

    public setBlockedCategories(blockedCategories: EngineMorphemeCategory[]): void {
        this.blockedCategories = blockedCategories;
    }

    public getBlockedConstructionTypes(): EngineConstructionType[] {
        return this.blockedConstructionTypes;
    }

    public setBlockedConstructionTypes(blockedConstructionTypes: EngineConstructionType[]): void {
        this.blockedConstructionTypes = blockedConstructionTypes;
    }

    public getBlockedPatternTags(): string[] {
        return this.blockedPatternTags;
    }

    public setBlockedPatternTags(blockedPatternTags: string[]): void {
        this.blockedPatternTags = blockedPatternTags;
    }

    public getBlockedTags(): string[] {
        return this.blockedTags;
    }

    public setBlockedTags(blockedTags: string[]): void {
        this.blockedTags = blockedTags;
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

    public getPreferredCategories(): EngineMorphemeCategory[] {
        return this.preferredCategories;
    }

    public setPreferredCategories(preferredCategories: EngineMorphemeCategory[]): void {
        this.preferredCategories = preferredCategories;
    }

    public getPreferredConstructionTypes(): EngineConstructionType[] {
        return this.preferredConstructionTypes;
    }

    public setPreferredConstructionTypes(preferredConstructionTypes: EngineConstructionType[]): void {
        this.preferredConstructionTypes = preferredConstructionTypes;
    }

    public getPreferredPatternTags(): string[] {
        return this.preferredPatternTags;
    }

    public setPreferredPatternTags(preferredPatternTags: string[]): void {
        this.preferredPatternTags = preferredPatternTags;
    }

    public getPreferredTags(): string[] {
        return this.preferredTags;
    }

    public setPreferredTags(preferredTags: string[]): void {
        this.preferredTags = preferredTags;
    }

    public getWeightBoost(): number {
        return this.weightBoost;
    }

    public setWeightBoost(weightBoost: number): void {
        this.weightBoost = weightBoost;
    }
}
