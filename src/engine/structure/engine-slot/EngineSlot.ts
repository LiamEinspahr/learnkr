import type { EngineMorphemeCategory } from "../engine-morpheme/EngineMorphemeCategory";
import type { EngineNumberSystem } from "../engine-morpheme/EngineNumberSystem";
import type { EngineAlterationDefinitionId } from "../engine-alteration-definition/EngineAlterationDefinition";
import type { EngineSlotRole } from "./EngineSlotRole";

export class EngineSlot {

    /* Names the morphemes this slot accepts outright. When it holds anything, it replaces tag
    matching for this slot, so a one-off choice does not need a tag invented to express it. The
    slot's structural constraints (category, number system, numeric range) still apply. */
    private allowedMorphemeIds: string[];
    private allowedTags: string[];
    private blockedTags: string[];
    private category: EngineMorphemeCategory;
    private chanceToInclude: number;
    private fallbackMorphemeId: string | null;
    private id: string;
    private isRequired: boolean;
    private linkedSlotId: string | null;
    private maxNumericValue: number | null;
    private minNumericValue: number | null;
    private notes: string;
    private requiredNumberSystem: EngineNumberSystem | null;
    private role: EngineSlotRole;
    private alterationDefinitionIds: EngineAlterationDefinitionId[];

    constructor(
        id: string,
        category: EngineMorphemeCategory,
        role: EngineSlotRole,
        isRequired: boolean,
        allowedTags: string[],
        blockedTags: string[],
        chanceToInclude: number,
        linkedSlotId: string | null,
        fallbackMorphemeId: string | null,
        notes: string,
        alterationDefinitionIds: EngineAlterationDefinitionId | EngineAlterationDefinitionId[] = [],
        requiredNumberSystem: EngineNumberSystem | null = null,
        minNumericValue: number | null = null,
        maxNumericValue: number | null = null,
        allowedMorphemeIds: string[] = []
    ) {
        this.id = id;
        this.category = category;
        this.role = role;
        this.isRequired = isRequired;
        this.allowedTags = allowedTags;
        this.blockedTags = blockedTags;
        this.chanceToInclude = chanceToInclude;
        this.linkedSlotId = linkedSlotId;
        this.fallbackMorphemeId = fallbackMorphemeId;
        this.notes = notes;
        this.alterationDefinitionIds = this.normalizeAlterationDefinitionIds(alterationDefinitionIds);
        this.requiredNumberSystem = requiredNumberSystem;
        this.minNumericValue = minNumericValue;
        this.maxNumericValue = maxNumericValue;
        this.allowedMorphemeIds = allowedMorphemeIds;
    }

    public getAllowedMorphemeIds(): string[] {
        return this.allowedMorphemeIds;
    }

    public setAllowedMorphemeIds(allowedMorphemeIds: string[]): void {
        this.allowedMorphemeIds = allowedMorphemeIds;
    }

    public getAllowedTags(): string[] {
        return this.allowedTags;
    }

    public setAllowedTags(allowedTags: string[]): void {
        this.allowedTags = allowedTags;
    }

    public getBlockedTags(): string[] {
        return this.blockedTags;
    }

    public setBlockedTags(blockedTags: string[]): void {
        this.blockedTags = blockedTags;
    }

    public getCategory(): EngineMorphemeCategory {
        return this.category;
    }

    public setCategory(category: EngineMorphemeCategory): void {
        this.category = category;
    }

    public getChanceToInclude(): number {
        return this.chanceToInclude;
    }

    public setChanceToInclude(chanceToInclude: number): void {
        this.chanceToInclude = chanceToInclude;
    }

    public getFallbackMorphemeId(): string | null {
        return this.fallbackMorphemeId;
    }

    public setFallbackMorphemeId(fallbackMorphemeId: string | null): void {
        this.fallbackMorphemeId = fallbackMorphemeId;
    }

    public getId(): string {
        return this.id;
    }

    public setId(id: string): void {
        this.id = id;
    }

    public getIsRequired(): boolean {
        return this.isRequired;
    }

    public setIsRequired(isRequired: boolean): void {
        this.isRequired = isRequired;
    }

    public getLinkedSlotId(): string | null {
        return this.linkedSlotId;
    }

    public setLinkedSlotId(linkedSlotId: string | null): void {
        this.linkedSlotId = linkedSlotId;
    }

    public getMaxNumericValue(): number | null {
        return this.maxNumericValue;
    }

    public setMaxNumericValue(maxNumericValue: number | null): void {
        this.maxNumericValue = maxNumericValue;
    }

    public getMinNumericValue(): number | null {
        return this.minNumericValue;
    }

    public setMinNumericValue(minNumericValue: number | null): void {
        this.minNumericValue = minNumericValue;
    }

    public getNotes(): string {
        return this.notes;
    }

    public setNotes(notes: string): void {
        this.notes = notes;
    }

    public getRole(): EngineSlotRole {
        return this.role;
    }

    public setRole(role: EngineSlotRole): void {
        this.role = role;
    }

    public getRequiredNumberSystem(): EngineNumberSystem | null {
        return this.requiredNumberSystem;
    }

    public setRequiredNumberSystem(requiredNumberSystem: EngineNumberSystem | null): void {
        this.requiredNumberSystem = requiredNumberSystem;
    }

    public getAlterationDefinitionId(): EngineAlterationDefinitionId {
        return this.alterationDefinitionIds[0] ?? "none";
    }

    public setAlterationDefinitionId(alterationDefinitionId: EngineAlterationDefinitionId): void {
        this.alterationDefinitionIds = this.normalizeAlterationDefinitionIds(alterationDefinitionId);
    }

    public getAlterationDefinitionIds(): EngineAlterationDefinitionId[] {
        return this.alterationDefinitionIds;
    }

    public setAlterationDefinitionIds(alterationDefinitionIds: EngineAlterationDefinitionId[]): void {
        this.alterationDefinitionIds = this.normalizeAlterationDefinitionIds(alterationDefinitionIds);
    }

    private normalizeAlterationDefinitionIds(
        alterationDefinitionIds: EngineAlterationDefinitionId | EngineAlterationDefinitionId[]
    ): EngineAlterationDefinitionId[] {
        const ids = Array.isArray(alterationDefinitionIds)
            ? alterationDefinitionIds
            : [alterationDefinitionIds];

        return ids
            .map((alterationDefinitionId) => alterationDefinitionId.trim())
            .filter((alterationDefinitionId) =>
                alterationDefinitionId !== "" && alterationDefinitionId !== "none"
            );
    }

}
