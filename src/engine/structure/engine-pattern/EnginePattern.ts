import type { EngineConstructionType } from "./EngineConstructionType";
import { EngineSlot } from "../engine-slot/EngineSlot";
import { buildVariantKey, type EngineVariantSelection } from "../engine-variant/EngineVariant";


export class EnginePattern {
    private constructionType: EngineConstructionType;
    private englishTemplate: string;
    /* Alternative English for particular rolls, keyed "group:value" — "tense:past". Korean marks
    tense and politeness on the verb; English marks tense with a different word and politeness not
    at all, so this is keyed on the axes that actually change the English. Anything unlisted falls
    back to englishTemplate. */
    private englishTemplatesByVariant: Record<string, string>;
    private id: string;
    private isEnabled: boolean;
    private koreanTemplate: string;
    private naturalnessTags: string[];
    private notes: string;
    private slots: EngineSlot[];
    private tags: string[];


    constructor(
        id: string,
        constructionType: EngineConstructionType,
        koreanTemplate: string,
        englishTemplate: string,
        slots: EngineSlot[],
        isEnabled: boolean,
        tags: string[],
        notes: string,
        naturalnessTags: string[] = [],
        englishTemplatesByVariant: Record<string, string> = {}
        ) {
            this.id = id;
            this.constructionType = constructionType;
            this.koreanTemplate = koreanTemplate;
            this.englishTemplate = englishTemplate;
            this.slots = slots;
            this.isEnabled = isEnabled;
            this.tags = tags;
            this.notes = notes;
            this.naturalnessTags = naturalnessTags;
            this.englishTemplatesByVariant = englishTemplatesByVariant;
        }

    public getConstructionType(): EngineConstructionType {
        return this.constructionType;
    }

    public setConstructionType(constructionType: EngineConstructionType): void {
        this.constructionType = constructionType;
    }

    public getId(): string {
        return this.id;
    }

    public setId(id: string): void {
        this.id = id;
    }

    public getKoreanTemplate(): string {
        return this.koreanTemplate;
    }

    public setKoreanTemplate(koreanTemplate: string): void {
        this.koreanTemplate = koreanTemplate;
    }

    public getEnglishTemplate(): string {
        return this.englishTemplate;
    }

    public getEnglishTemplatesByVariant(): Record<string, string> {
        return this.englishTemplatesByVariant;
    }

    public setEnglishTemplatesByVariant(englishTemplatesByVariant: Record<string, string>): void {
        this.englishTemplatesByVariant = englishTemplatesByVariant;
    }

    /* The English for a particular roll. Checked group by group so a pattern can vary its
    English on tense while ignoring speech level, which English does not mark. */
    public getEnglishTemplateForVariants(selection: EngineVariantSelection): string {
        for (const [group, value] of Object.entries(selection)) {
            const template = this.englishTemplatesByVariant[buildVariantKey(group, value)];

            if (template !== undefined && template.trim() !== "") {
                return template;
            }
        }

        return this.englishTemplate;
    }

    public setEnglishTemplate(englishTemplate: string): void {
        this.englishTemplate = englishTemplate;
    }

    public getSlots(): EngineSlot[] {
        return this.slots;
    }

    public setSlots(slots: EngineSlot[]): void {
        this.slots = slots;
    }

    public getIsEnabled(): boolean {
        return this.isEnabled;
    }

    public setIsEnabled(isEnabled: boolean): void {
        this.isEnabled = isEnabled;
    }

    public getTags(): string[] {
        return this.tags;
    }

    public setTags(tags: string[]): void {
        this.tags = tags;
    }

    public getNotes(): string {
        return this.notes;
    }

    public setNotes(notes: string): void {
        this.notes = notes;
    }

    public getNaturalnessTags(): string[] {
        return this.naturalnessTags;
    }

    public setNaturalnessTags(naturalnessTags: string[]): void {
        this.naturalnessTags = naturalnessTags;
    }



}
