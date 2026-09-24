import type { EngineMorphemeCategory } from "../engine-morpheme/EngineMorphemeCategory";
import type { EngineNumberSystem } from "../engine-morpheme/EngineNumberSystem";
import type { EngineAlterationDefinitionId } from "../engine-alteration-definition/EngineAlterationDefinition";
import type { EngineSlotRole } from "./EngineSlotRole";
import type { EngineSlotKind } from "./EngineSlotKind";
import {
    engineSlotFieldDefaults,
    type EngineSlotFields,
    type EngineSlotInput,
} from "./EngineSlotFields";

export class EngineSlot {

    /* Distinguishes a slot that resolves a morpheme from one that carries fixed text. A
    literal skips morpheme selection entirely, so every field below that filters the lexicon
    is inert for it: category, tags, named morphemes, number system, numeric range, fallback,
    link, and alteration chain. */
    private kind: EngineSlotKind;
    private literalEnglish: string;
    private literalKorean: string;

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
    private learnerNote: string;
    private learnerNotesByMorphemeId: Record<string, string>;
    private requiredNumberSystem: EngineNumberSystem | null;
    /* Names a slot this one cannot appear without, for pairs that are only grammatical
    together: a counter needs its quantity, a particle needs its host. The dependency gates
    inclusion ahead of chanceToInclude and ahead of isRequired, since a slot required inside a
    phrase that was itself dropped has nothing to attach to. */
    private requiresSlotId: string | null;
    private excludedBySlotId: string | null;
    private differentFromSlotId: string | null;
    private role: EngineSlotRole;
    private alterationDefinitionIds: EngineAlterationDefinitionId[];

    /* Takes the field bag rather than a positional list. Anything omitted falls back to
    engineSlotFieldDefaults, which is what lets a config stored before a field existed
    deserialize without a migration step. */
    constructor(fields: EngineSlotInput) {
        const { alterationDefinitionId, ...providedFields } = fields;

        /* The migration lives beside the field it migrates rather than in the persistence
        layer, so anything building a slot from stored data gets it for free. */
        const alterationDefinitionIds =
            providedFields.alterationDefinitionIds ??
            (alterationDefinitionId === undefined ? undefined : [alterationDefinitionId]);

        const resolvedFields: EngineSlotFields = {
            ...engineSlotFieldDefaults,
            ...this.withoutUndefinedValues({ ...providedFields, alterationDefinitionIds }),
        };

        this.id = resolvedFields.id;
        this.kind = resolvedFields.kind;
        this.category = resolvedFields.category;
        this.role = resolvedFields.role;
        this.isRequired = resolvedFields.isRequired;
        this.chanceToInclude = resolvedFields.chanceToInclude;
        this.allowedTags = resolvedFields.allowedTags;
        this.blockedTags = resolvedFields.blockedTags;
        this.allowedMorphemeIds = resolvedFields.allowedMorphemeIds;
        this.linkedSlotId = resolvedFields.linkedSlotId;
        this.requiresSlotId = resolvedFields.requiresSlotId;
        this.excludedBySlotId = resolvedFields.excludedBySlotId;
        this.differentFromSlotId = resolvedFields.differentFromSlotId;
        this.fallbackMorphemeId = resolvedFields.fallbackMorphemeId;
        this.requiredNumberSystem = resolvedFields.requiredNumberSystem;
        this.minNumericValue = resolvedFields.minNumericValue;
        this.maxNumericValue = resolvedFields.maxNumericValue;
        this.alterationDefinitionIds =
            this.normalizeAlterationDefinitionIds(resolvedFields.alterationDefinitionIds);
        this.literalKorean = resolvedFields.literalKorean;
        this.literalEnglish = resolvedFields.literalEnglish;
        this.notes = resolvedFields.notes;
        this.learnerNote = resolvedFields.learnerNote;
        this.learnerNotesByMorphemeId =
            this.normalizeLearnerNotes(resolvedFields.learnerNotesByMorphemeId);
    }

    /* Hands the slot back as plain data, for persistence and for pattern templates. Keeping
    this beside the constructor is what stops the stored shape and the class from drifting. */
    public toFields(): EngineSlotFields {
        return {
            id: this.id,
            kind: this.kind,
            category: this.category,
            role: this.role,
            isRequired: this.isRequired,
            chanceToInclude: this.chanceToInclude,
            allowedTags: this.allowedTags,
            blockedTags: this.blockedTags,
            allowedMorphemeIds: this.allowedMorphemeIds,
            linkedSlotId: this.linkedSlotId,
            requiresSlotId: this.requiresSlotId,
            excludedBySlotId: this.excludedBySlotId,
            differentFromSlotId: this.differentFromSlotId,
            fallbackMorphemeId: this.fallbackMorphemeId,
            requiredNumberSystem: this.requiredNumberSystem,
            minNumericValue: this.minNumericValue,
            maxNumericValue: this.maxNumericValue,
            alterationDefinitionIds: this.alterationDefinitionIds,
            literalKorean: this.literalKorean,
            literalEnglish: this.literalEnglish,
            notes: this.notes,
            learnerNote: this.learnerNote,
            learnerNotesByMorphemeId: this.learnerNotesByMorphemeId,
        };
    }

    /* Typing a note and then clearing it would otherwise leave the morpheme's id behind with an
    empty string, so a slot would accumulate a key per word ever considered. Normalizing on
    construction rather than in the editor means an imported config is cleaned too. */
    private normalizeLearnerNotes(
        learnerNotesByMorphemeId: Record<string, string>
    ): Record<string, string> {
        return Object.fromEntries(
            Object.entries(learnerNotesByMorphemeId)
                .map(([morphemeId, note]) => [morphemeId, note.trim()] as const)
                .filter(([, note]) => note !== "")
        );
    }

    /* An explicit undefined has to read as absent, or spreading a partially filled form state
    would overwrite a default with undefined and leave the field genuinely unset. */
    private withoutUndefinedValues(fields: EngineSlotInput): EngineSlotInput {
        return Object.fromEntries(
            Object.entries(fields).filter(([, value]) => value !== undefined)
        ) as EngineSlotInput;
    }

    public getKind(): EngineSlotKind {
        return this.kind;
    }

    public setKind(kind: EngineSlotKind): void {
        this.kind = kind;
    }

    public getIsLiteral(): boolean {
        return this.kind === "literal";
    }

    public getLiteralKorean(): string {
        return this.literalKorean;
    }

    public setLiteralKorean(literalKorean: string): void {
        this.literalKorean = literalKorean;
    }

    public getLiteralEnglish(): string {
        return this.literalEnglish;
    }

    public setLiteralEnglish(literalEnglish: string): void {
        this.literalEnglish = literalEnglish;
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

    public getLearnerNote(): string {
        return this.learnerNote;
    }

    public setLearnerNote(learnerNote: string): void {
        this.learnerNote = learnerNote;
    }

    public getLearnerNotesByMorphemeId(): Record<string, string> {
        return this.learnerNotesByMorphemeId;
    }

    public setLearnerNotesByMorphemeId(
        learnerNotesByMorphemeId: Record<string, string>
    ): void {
        this.learnerNotesByMorphemeId = this.normalizeLearnerNotes(learnerNotesByMorphemeId);
    }

    /* Empty when this slot says nothing about that particular word, which is the usual case. */
    public getLearnerNoteForMorphemeId(morphemeId: string): string {
        return this.learnerNotesByMorphemeId[morphemeId] ?? "";
    }

    public getRequiresSlotId(): string | null {
        return this.requiresSlotId;
    }

    public setRequiresSlotId(requiresSlotId: string | null): void {
        this.requiresSlotId = requiresSlotId;
    }

    public getExcludedBySlotId(): string | null {
        return this.excludedBySlotId;
    }

    public setExcludedBySlotId(excludedBySlotId: string | null): void {
        this.excludedBySlotId = excludedBySlotId;
    }

    public getDifferentFromSlotId(): string | null {
        return this.differentFromSlotId;
    }

    public setDifferentFromSlotId(differentFromSlotId: string | null): void {
        this.differentFromSlotId = differentFromSlotId;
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
