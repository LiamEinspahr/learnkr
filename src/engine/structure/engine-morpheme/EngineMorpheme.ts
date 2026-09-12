import { hasFinalBatchim, getPredicateStem, getStemBatchim } from "../../hangul/Hangul";
import type { EngineMorphemeCategory } from "./EngineMorphemeCategory";
import type { EngineMorphemeFormality } from "./EngineMorphemeFormality";
import type { EngineNumberSystem } from "./EngineNumberSystem";
import {
    engineMorphemeFieldDefaults,
    type EngineMorphemeFields,
    type EngineMorphemeInput,
} from "./EngineMorphemeFields";

export class EngineMorpheme {

    private category: EngineMorphemeCategory;
    private english: string;
    private formalities: EngineMorphemeFormality[];
    private id: string;
    private isEnabled: boolean;
    private korean: string;
    private learnerNote: string;
    private naturalnessTags: string[];
    private notes: string;
    private numericValue: number | null;
    private numberSystem: EngineNumberSystem | null;
    private tags: string[];

    constructor(fields: EngineMorphemeInput) {
        const { formality, hasBatchim: _hasBatchim, ...providedFields } = fields;

        /* A morpheme used to carry exactly one formality, where neutral meant "suits any speech
        level". That is the empty list now, so the two readings agree. */
        const formalities = providedFields.formalities ??
            (formality === undefined || formality === "neutral" ? undefined : [formality]);

        const resolvedFields: EngineMorphemeFields = {
            ...engineMorphemeFieldDefaults,
            ...this.withoutUndefinedValues({ ...providedFields, formalities }),
        };

        this.id = resolvedFields.id;
        this.korean = resolvedFields.korean;
        this.english = resolvedFields.english;
        this.category = resolvedFields.category;
        this.tags = resolvedFields.tags;
        this.naturalnessTags = resolvedFields.naturalnessTags;
        this.isEnabled = resolvedFields.isEnabled;
        this.formalities = resolvedFields.formalities;
        this.numberSystem = resolvedFields.numberSystem ?? this.inferNumberSystemFromTags(resolvedFields.tags);
        this.numericValue = resolvedFields.numericValue;
        this.notes = resolvedFields.notes;
        this.learnerNote = resolvedFields.learnerNote;
    }

    public toFields(): EngineMorphemeFields {
        return {
            id: this.id,
            korean: this.korean,
            english: this.english,
            category: this.category,
            tags: this.tags,
            naturalnessTags: this.naturalnessTags,
            isEnabled: this.isEnabled,
            formalities: this.formalities,
            numberSystem: this.numberSystem,
            numericValue: this.numericValue,
            notes: this.notes,
            learnerNote: this.learnerNote,
        };
    }

    private withoutUndefinedValues(
        fields: Partial<EngineMorphemeFields> & { id: string }
    ): Partial<EngineMorphemeFields> & { id: string } {
        return Object.fromEntries(
            Object.entries(fields).filter(([, value]) => value !== undefined)
        ) as Partial<EngineMorphemeFields> & { id: string };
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

    public getFormalities(): EngineMorphemeFormality[] {
        return this.formalities;
    }

    public setFormalities(formalities: EngineMorphemeFormality[]): void {
        this.formalities = formalities;
    }

    /* Collapses the set back to the single value older code expects. An empty list is neutral,
    which is exactly what it used to mean. */
    public getFormality(): EngineMorphemeFormality {
        return this.formalities[0] ?? "neutral";
    }

    /* Whether this word suits a given speech level. An unconstrained morpheme suits all of them,
    which is most of the lexicon: 커피 is 커피 however politely you ask. */
    public suitsFormality(formality: EngineMorphemeFormality): boolean {
        return this.formalities.length === 0 || this.formalities.includes(formality);
    }

    /* Derived rather than stored. It was a hand-entered boolean the engine never read, free to
    contradict the Korean beside it; the alteration rules always computed it from the text. */
    public getHasBatchim(): boolean {
        return hasFinalBatchim(getPredicateStem(this.korean));
    }

    public getStemBatchim(): string | null {
        return getStemBatchim(this.korean);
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

    public getLearnerNote(): string {
        return this.learnerNote;
    }

    public setLearnerNote(learnerNote: string): void {
        this.learnerNote = learnerNote;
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
