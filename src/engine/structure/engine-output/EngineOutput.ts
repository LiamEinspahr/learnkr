import type { EngineVariantSelection } from "../engine-variant/EngineVariant";
import type { EngineOutputSlotDetail } from "./EngineOutputSlotDetail";

export class EngineOutput {

    /* What this generation rolled. resolvedSlotMorphemeIds says which words were chosen;
    this says under which reading, and it is the only record of why one ending fired. */
    private activeVariants: EngineVariantSelection;
    private english: string;
    private id: string;
    private isComplete: boolean;
    private korean: string;
    private notes: string;
    private patternId: string;
    private resolvedSlotMorphemeIds: Record<string, string>;
    /* Every slot the pattern declared, included or dropped. The id map above only covers the
    slots that landed a morpheme, so it cannot say what a missing slot was or why it left. */
    private slotDetails: EngineOutputSlotDetail[];

    constructor(
        id: string,
        korean: string,
        english: string,
        patternId: string,
        resolvedSlotMorphemeIds: Record<string, string>,
        slotDetails: EngineOutputSlotDetail[],
        activeVariants: EngineVariantSelection,
        isComplete: boolean,
        notes: string
    ) {
        this.id = id;
        this.korean = korean;
        this.english = english;
        this.patternId = patternId;
        this.resolvedSlotMorphemeIds = resolvedSlotMorphemeIds;
        this.slotDetails = slotDetails;
        this.activeVariants = activeVariants;
        this.isComplete = isComplete;
        this.notes = notes;
    }

    public getActiveVariants(): EngineVariantSelection {
        return this.activeVariants;
    }

    public setActiveVariants(activeVariants: EngineVariantSelection): void {
        this.activeVariants = activeVariants;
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

    public getSlotDetails(): EngineOutputSlotDetail[] {
        return this.slotDetails;
    }

    public setSlotDetails(slotDetails: EngineOutputSlotDetail[]): void {
        this.slotDetails = slotDetails;
    }
}
