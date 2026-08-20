export type EngineVariationMode =
    | "newEverything"
    | "samePatternNewMorphemes"
    | "sameMorphemesNewPattern"
    | "sameMeaningDifferentRegister"
    | "samePatternDifferentConstruction"
    | "toggleNegative"
    | "changeTense"
    | "changeFormality"
    | "changeSemanticFrame"
    | "minimalPair";

export class EngineVariationControl {

    private blockedConstructionTypes: string[];
    private blockedMorphemeIds: string[];
    private blockedPatternIds: string[];
    private id: string;
    private isEnabled: boolean;
    private lockedMorphemeIds: string[];
    private lockedPatternId: string | null;
    private lockedRegisterProfileId: string | null;
    private lockedSemanticFrameId: string | null;
    private mode: EngineVariationMode;
    private notes: string;
    private preferredConstructionTypes: string[];
    private preferredMorphemeIds: string[];
    private preferredPatternIds: string[];
    private targetRegisterProfileId: string | null;
    private targetSemanticFrameId: string | null;

    constructor(
        id: string,
        mode: EngineVariationMode,
        lockedPatternId: string | null,
        lockedMorphemeIds: string[],
        lockedSemanticFrameId: string | null,
        lockedRegisterProfileId: string | null,
        targetSemanticFrameId: string | null,
        targetRegisterProfileId: string | null,
        preferredPatternIds: string[],
        blockedPatternIds: string[],
        preferredMorphemeIds: string[],
        blockedMorphemeIds: string[],
        preferredConstructionTypes: string[],
        blockedConstructionTypes: string[],
        isEnabled: boolean,
        notes: string
    ) {
        this.id = id;
        this.mode = mode;
        this.lockedPatternId = lockedPatternId;
        this.lockedMorphemeIds = lockedMorphemeIds;
        this.lockedSemanticFrameId = lockedSemanticFrameId;
        this.lockedRegisterProfileId = lockedRegisterProfileId;
        this.targetSemanticFrameId = targetSemanticFrameId;
        this.targetRegisterProfileId = targetRegisterProfileId;
        this.preferredPatternIds = preferredPatternIds;
        this.blockedPatternIds = blockedPatternIds;
        this.preferredMorphemeIds = preferredMorphemeIds;
        this.blockedMorphemeIds = blockedMorphemeIds;
        this.preferredConstructionTypes = preferredConstructionTypes;
        this.blockedConstructionTypes = blockedConstructionTypes;
        this.isEnabled = isEnabled;
        this.notes = notes;
    }

    public getBlockedConstructionTypes(): string[] {
        return this.blockedConstructionTypes;
    }

    public setBlockedConstructionTypes(blockedConstructionTypes: string[]): void {
        this.blockedConstructionTypes = blockedConstructionTypes;
    }

    public getBlockedMorphemeIds(): string[] {
        return this.blockedMorphemeIds;
    }

    public setBlockedMorphemeIds(blockedMorphemeIds: string[]): void {
        this.blockedMorphemeIds = blockedMorphemeIds;
    }

    public getBlockedPatternIds(): string[] {
        return this.blockedPatternIds;
    }

    public setBlockedPatternIds(blockedPatternIds: string[]): void {
        this.blockedPatternIds = blockedPatternIds;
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

    public getLockedMorphemeIds(): string[] {
        return this.lockedMorphemeIds;
    }

    public setLockedMorphemeIds(lockedMorphemeIds: string[]): void {
        this.lockedMorphemeIds = lockedMorphemeIds;
    }

    public getLockedPatternId(): string | null {
        return this.lockedPatternId;
    }

    public setLockedPatternId(lockedPatternId: string | null): void {
        this.lockedPatternId = lockedPatternId;
    }

    public getLockedRegisterProfileId(): string | null {
        return this.lockedRegisterProfileId;
    }

    public setLockedRegisterProfileId(lockedRegisterProfileId: string | null): void {
        this.lockedRegisterProfileId = lockedRegisterProfileId;
    }

    public getLockedSemanticFrameId(): string | null {
        return this.lockedSemanticFrameId;
    }

    public setLockedSemanticFrameId(lockedSemanticFrameId: string | null): void {
        this.lockedSemanticFrameId = lockedSemanticFrameId;
    }

    public getMode(): EngineVariationMode {
        return this.mode;
    }

    public setMode(mode: EngineVariationMode): void {
        this.mode = mode;
    }

    public getNotes(): string {
        return this.notes;
    }

    public setNotes(notes: string): void {
        this.notes = notes;
    }

    public getPreferredConstructionTypes(): string[] {
        return this.preferredConstructionTypes;
    }

    public setPreferredConstructionTypes(preferredConstructionTypes: string[]): void {
        this.preferredConstructionTypes = preferredConstructionTypes;
    }

    public getPreferredMorphemeIds(): string[] {
        return this.preferredMorphemeIds;
    }

    public setPreferredMorphemeIds(preferredMorphemeIds: string[]): void {
        this.preferredMorphemeIds = preferredMorphemeIds;
    }

    public getPreferredPatternIds(): string[] {
        return this.preferredPatternIds;
    }

    public setPreferredPatternIds(preferredPatternIds: string[]): void {
        this.preferredPatternIds = preferredPatternIds;
    }

    public getTargetRegisterProfileId(): string | null {
        return this.targetRegisterProfileId;
    }

    public setTargetRegisterProfileId(targetRegisterProfileId: string | null): void {
        this.targetRegisterProfileId = targetRegisterProfileId;
    }

    public getTargetSemanticFrameId(): string | null {
        return this.targetSemanticFrameId;
    }

    public setTargetSemanticFrameId(targetSemanticFrameId: string | null): void {
        this.targetSemanticFrameId = targetSemanticFrameId;
    }
}
