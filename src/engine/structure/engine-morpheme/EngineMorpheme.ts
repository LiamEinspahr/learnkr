import type { EngineMorphemeCategory } from "./EngineMorphemeCategory";
import type { EngineMorphemeFormality } from "./EngineMorphemeFormality";
import type { EngineNumberSystem } from "./EngineNumberSystem";

export class EngineMorpheme {

    private category: EngineMorphemeCategory;
    private english: string;
    private formality: EngineMorphemeFormality;
    private hasBatchim: boolean;
    private id: string;
    private isEnabled: boolean;
    private korean: string;
    private naturalnessTags: string[];
    private notes: string;
    private numericValue: number | null;
    private numberSystem: EngineNumberSystem | null;
    private tags: string[];

    constructor(
        id: string,
        korean: string,
        english: string,
        category: EngineMorphemeCategory,
        tags: string[],
        isEnabled: boolean,
        hasBatchim: boolean,
        formality: EngineMorphemeFormality,
        notes: string,
        naturalnessTags: string[] = [],
        numberSystem: EngineNumberSystem | null = null,
        numericValue: number | null = null
    ) {
        this.id = id;
        this.korean = korean;
        this.english = english;
        this.category = category;
        this.tags = tags;
        this.isEnabled = isEnabled;
        this.hasBatchim = hasBatchim;
        this.formality = formality;
        this.notes = notes;
        this.naturalnessTags = naturalnessTags;
        this.numberSystem = numberSystem ?? this.inferNumberSystemFromTags(tags);
        this.numericValue = numericValue;
    }

    public getCategory(): EngineMorphemeCategory {
        return this.category;
    }

    public setCategory(category: EngineMorphemeCategory): void {
        this.category = category;
    }

    public getEnglish(): string {
        return this.english;
    }

    public setEnglish(english: string): void {
        this.english = english;
    }

    public getFormality(): EngineMorphemeFormality {
        return this.formality;
    }

    public setFormality(formality: EngineMorphemeFormality): void {
        this.formality = formality;
    }

    public getHasBatchim(): boolean {
        return this.hasBatchim;
    }

    public setHasBatchim(hasBatchim: boolean): void {
        this.hasBatchim = hasBatchim;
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

    public getKorean(): string {
        return this.korean;
    }

    public setKorean(korean: string): void {
        this.korean = korean;
    }

    public getNotes(): string {
        return this.notes;
    }

    public setNotes(notes: string): void {
        this.notes = notes;
    }

    public getNumericValue(): number | null {
        return this.numericValue;
    }

    public setNumericValue(numericValue: number | null): void {
        this.numericValue = numericValue;
    }

    public getNumberSystem(): EngineNumberSystem | null {
        return this.numberSystem;
    }

    public setNumberSystem(numberSystem: EngineNumberSystem | null): void {
        this.numberSystem = numberSystem;
    }

    public getNaturalnessTags(): string[] {
        return this.naturalnessTags;
    }

    public setNaturalnessTags(naturalnessTags: string[]): void {
        this.naturalnessTags = naturalnessTags;
    }

    public getTags(): string[] {
        return this.tags;
    }

    public setTags(tags: string[]): void {
        this.tags = tags;
    }

    private inferNumberSystemFromTags(tags: string[]): EngineNumberSystem | null {
        if (tags.includes("native_number")) {
            return "native";
        }

        if (tags.includes("sino_number")) {
            return "sino";
        }

        return null;
    }
}
