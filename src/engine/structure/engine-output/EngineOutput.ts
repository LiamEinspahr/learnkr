export class EngineOutput {

    private english: string;
    private id: string;
    private isComplete: boolean;
    private korean: string;
    private notes: string;
    private patternId: string;
    private resolvedSlotMorphemeIds: Record<string, string>;

    constructor(
        id: string,
        korean: string,
        english: string,
        patternId: string,
        resolvedSlotMorphemeIds: Record<string, string>,
        isComplete: boolean,
        notes: string
    ) {
        this.id = id;
        this.korean = korean;
        this.english = english;
        this.patternId = patternId;
        this.resolvedSlotMorphemeIds = resolvedSlotMorphemeIds;
        this.isComplete = isComplete;
        this.notes = notes;
    }

    public getEnglish(): string {
        return this.english;
    }

    public setEnglish(english: string): void {
        this.english = english;
    }

    public getId(): string {
        return this.id;
    }

    public setId(id: string): void {
        this.id = id;
    }

    public getIsComplete(): boolean {
        return this.isComplete;
    }

    public setIsComplete(isComplete: boolean): void {
        this.isComplete = isComplete;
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

    public getPatternId(): string {
        return this.patternId;
    }

    public setPatternId(patternId: string): void {
        this.patternId = patternId;
    }

    public getResolvedSlotMorphemeIds(): Record<string, string> {
        return this.resolvedSlotMorphemeIds;
    }

    public setResolvedSlotMorphemeIds(resolvedSlotMorphemeIds: Record<string, string>): void {
        this.resolvedSlotMorphemeIds = resolvedSlotMorphemeIds;
    }
}
