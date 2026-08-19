import { EngineSlot } from "../engine-slot/EngineSlot";


export class EnginePattern {
    private id: string;
    private koreanTemplate: string;
    private englishTemplate: string;
    private slots: EngineSlot[];
    private isEnabled: boolean;
    private tags: string[];
    private notes: string;


    constructor(
        id: string,
        koreanTemplate: string,
        englishTemplate: string,
        slots: EngineSlot[],
        isEnabled: boolean,
        tags: string[],
        notes: string
        ) {
            this.id = id;
            this.koreanTemplate = koreanTemplate;
            this.englishTemplate = englishTemplate;
            this.slots = slots;
            this.isEnabled = isEnabled;
            this.tags = tags;
            this.notes = notes;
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



}
