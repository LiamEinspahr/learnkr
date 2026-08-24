/* Practice-time controls for a single pattern. hideMode drives the recall drill in the
practice UI, and lockedSlotIds pins chosen slots so regenerating only varies the rest.
Both only apply when a specific pattern is selected, never to a random one. */
export type EngineHideMode =
    | "off"
    | "hideKorean"
    | "hideEnglish"
    | "hideRandom";

export class EngineVariationControl {

    private hideMode: EngineHideMode;
    private id: string;
    private isEnabled: boolean;
    private lockedSlotIds: string[];
    private notes: string;

    constructor(
        id: string,
        hideMode: EngineHideMode,
        lockedSlotIds: string[],
        isEnabled: boolean,
        notes: string
    ) {
        this.id = id;
        this.hideMode = hideMode;
        this.lockedSlotIds = lockedSlotIds;
        this.isEnabled = isEnabled;
        this.notes = notes;
    }

    public getHideMode(): EngineHideMode {
        return this.hideMode;
    }

    public setHideMode(hideMode: EngineHideMode): void {
        this.hideMode = hideMode;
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

    public getLockedSlotIds(): string[] {
        return this.lockedSlotIds;
    }

    public setLockedSlotIds(lockedSlotIds: string[]): void {
        this.lockedSlotIds = lockedSlotIds;
    }

    public getNotes(): string {
        return this.notes;
    }

    public setNotes(notes: string): void {
        this.notes = notes;
    }
}
