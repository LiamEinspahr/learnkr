import type { EngineMorphemeCategory } from "../engine-morpheme/EngineMorphemeCategory";
import type { EngineMorphemeFormality } from "../engine-morpheme/EngineMorphemeFormality";
import type { EngineConstructionType } from "../engine-pattern/EngineConstructionType";
import type { EngineVariantOptions } from "../engine-variant/EngineVariant";
import { SPEECH_LEVEL_GROUP } from "../engine-variant/EngineVariant";
import {
    engineGenerationProfileFieldDefaults,
    type EngineGenerationProfileFields,
    type EngineGenerationProfileInput,
    type EngineGenerationProfileKind,
} from "./EngineGenerationProfileFields";

/* One filter over what a generation may use, replacing the separate semantic frame and register
profile classes. They had the same shape — preferred and blocked pairs over tags, categories,
pattern tags and construction types — and differed only in that one of them also carried speech
levels. Keeping them apart bought two fixed axes; a single stackable type buys as many as there
is data for. */
export class EngineGenerationProfile {

    private blockedCategories: EngineMorphemeCategory[];
    private blockedConstructionTypes: EngineConstructionType[];
    private blockedFormalities: EngineMorphemeFormality[];
    private blockedNaturalnessTags: string[];
    private blockedPatternTags: string[];
    private blockedTags: string[];
    private id: string;
    private isEnabled: boolean;
    private kind: EngineGenerationProfileKind;
    private notes: string;
    private preferredCategories: EngineMorphemeCategory[];
    private preferredConstructionTypes: EngineConstructionType[];
    private preferredNaturalnessTags: string[];
    private preferredPatternTags: string[];
    private preferredTags: string[];
    private variants: EngineVariantOptions;
    private weightBoost: number;

    constructor(fields: EngineGenerationProfileInput) {
        const { preferredFormalities, registers, ...providedFields } = fields;

        /* Speech levels have lived in two earlier places: preferredFormalities on the old
        register profile class, then a registers list. Both fold into the speechLevel group so a
        config from either era loads without a migration step. */
        const legacySpeechLevels = registers ?? preferredFormalities;
        const variants = providedFields.variants ?? (
            legacySpeechLevels === undefined
                ? undefined
                : { [SPEECH_LEVEL_GROUP]: legacySpeechLevels }
        );

        const resolvedFields: EngineGenerationProfileFields = {
            ...engineGenerationProfileFieldDefaults,
            ...this.withoutUndefinedValues({ ...providedFields, variants }),
        };

        this.id = resolvedFields.id;
        this.kind = resolvedFields.kind;
        this.variants = resolvedFields.variants;
        this.blockedFormalities = resolvedFields.blockedFormalities;
        this.preferredNaturalnessTags = resolvedFields.preferredNaturalnessTags;
        this.blockedNaturalnessTags = resolvedFields.blockedNaturalnessTags;
        this.preferredTags = resolvedFields.preferredTags;
        this.blockedTags = resolvedFields.blockedTags;
        this.preferredCategories = resolvedFields.preferredCategories;
        this.blockedCategories = resolvedFields.blockedCategories;
        this.preferredPatternTags = resolvedFields.preferredPatternTags;
        this.blockedPatternTags = resolvedFields.blockedPatternTags;
        this.preferredConstructionTypes = resolvedFields.preferredConstructionTypes;
        this.blockedConstructionTypes = resolvedFields.blockedConstructionTypes;
        this.weightBoost = resolvedFields.weightBoost;
        this.isEnabled = resolvedFields.isEnabled;
        this.notes = resolvedFields.notes;
    }

    public toFields(): EngineGenerationProfileFields {
        return {
            id: this.id,
            kind: this.kind,
            variants: this.variants,
            blockedFormalities: this.blockedFormalities,
            preferredNaturalnessTags: this.preferredNaturalnessTags,
            blockedNaturalnessTags: this.blockedNaturalnessTags,
            preferredTags: this.preferredTags,
            blockedTags: this.blockedTags,
            preferredCategories: this.preferredCategories,
            blockedCategories: this.blockedCategories,
            preferredPatternTags: this.preferredPatternTags,
            blockedPatternTags: this.blockedPatternTags,
            preferredConstructionTypes: this.preferredConstructionTypes,
            blockedConstructionTypes: this.blockedConstructionTypes,
            weightBoost: this.weightBoost,
            isEnabled: this.isEnabled,
            notes: this.notes,
        };
    }

    private withoutUndefinedValues(
        fields: Partial<EngineGenerationProfileFields> & { id: string }
    ): Partial<EngineGenerationProfileFields> & { id: string } {
        return Object.fromEntries(
            Object.entries(fields).filter(([, value]) => value !== undefined)
        ) as Partial<EngineGenerationProfileFields> & { id: string };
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

    public getBlockedFormalities(): EngineMorphemeFormality[] {
        return this.blockedFormalities;
    }

    public setBlockedFormalities(blockedFormalities: EngineMorphemeFormality[]): void {
        this.blockedFormalities = blockedFormalities;
    }

    public getBlockedNaturalnessTags(): string[] {
        return this.blockedNaturalnessTags;
    }

    public setBlockedNaturalnessTags(blockedNaturalnessTags: string[]): void {
        this.blockedNaturalnessTags = blockedNaturalnessTags;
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

    public getKind(): EngineGenerationProfileKind {
        return this.kind;
    }

    public setKind(kind: EngineGenerationProfileKind): void {
        this.kind = kind;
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

    public getPreferredNaturalnessTags(): string[] {
        return this.preferredNaturalnessTags;
    }

    public setPreferredNaturalnessTags(preferredNaturalnessTags: string[]): void {
        this.preferredNaturalnessTags = preferredNaturalnessTags;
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

    public getVariants(): EngineVariantOptions {
        return this.variants;
    }

    public setVariants(variants: EngineVariantOptions): void {
        this.variants = variants;
    }

    /* The speech levels this profile permits, which is the group nearly every caller wants. */
    public getSpeechLevels(): string[] {
        return this.variants[SPEECH_LEVEL_GROUP] ?? [];
    }

    public getWeightBoost(): number {
        return this.weightBoost;
    }

    public setWeightBoost(weightBoost: number): void {
        this.weightBoost = weightBoost;
    }
}
