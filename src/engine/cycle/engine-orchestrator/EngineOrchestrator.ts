import { EngineMorpheme } from "../../structure/engine-morpheme/EngineMorpheme";
import { EnginePattern } from "../../structure/engine-pattern/EnginePattern";
import type { EngineSlot } from "../../structure/engine-slot/EngineSlot";

import { EngineAlteration } from "../engine-alteration/EngineAlteration";
import type { ResolvedEngineSlot } from "../../structure/engine-resolved-slot/ResolvedEngineSlot";
import type { ResolvedEnginePattern } from "../../structure/engine-resolved-pattern/ResolvedEnginePattern";
import type { EngineAlterationDefinition } from "../../structure/engine-alteration-definition/EngineAlterationDefinition";
import type { EngineSlotExclusionReason } from "../../structure/engine-resolved-slot/EngineSlotExclusionReason";
import type { EngineVariantSelection } from "../../structure/engine-variant/EngineVariant";
import type { EngineGenerationProfile } from "../../structure/engine-generation-profile/EngineGenerationProfile";
import {
    doesProfileAllowMorpheme,
    getSelectedSpeechLevel,
} from "../../structure/engine-generation-profile/EngineGenerationProfileFilter";
import {
    doesMorphemeMatchSlotStructure,
    getSharedTags,
    isMorphemeEligibleForSlot,
} from "../../structure/engine-slot/EngineSlotEligibility";

/* What one slot needs to know to resolve itself: the fixed inputs for this generation, plus
what the slots ahead of it already produced. The two records are written by the fold as it
runs, which is why they are handed over rather than rebuilt per slot. */
type SlotResolutionContext = {
    morphemes: EngineMorpheme[];
    lockedSlotMorphemeIds: Record<string, string>;
    forcedSlotIds: Set<string>;
    /* Rivals of the slots a lock pinned, which have to lose so the lock can win. */
    suppressedSlotIds: Set<string>;
    /* Words a slot must not draw because a later slot that has to differ from it was pinned to
    them. differentFromSlotId only looks backwards, so without this a lock on the second clause
    could be matched by the first. */
    reservedMorphemeIdsBySlotId: Record<string, Set<string>>;
    /* Settled once for the whole sentence, before any slot resolves, so the pronoun and the
    ending cannot disagree about how polite this sentence is. */
    activeProfile: EngineGenerationProfile | null;
    activeVariants: EngineVariantSelection;
    /* The source of every random draw in this generation. Held here rather than on the
    orchestrator, so a seeded generation (a flashcard draws its sentence from a seed, so both
    sides show the same one) cannot leak its sequence into any other. */
    random: () => number;
    resolvedSlots: Record<string, ResolvedEngineSlot>;
    resolvedSlotMorphemeIds: Record<string, string>;
};

/* The pass that turns resolved slots into their final forms (conjugation, particles). The
orchestrator only needs this one method, so a different pass, or the Korean pass followed by an
English one, can stand in without the orchestrator changing. */
export type EngineAlterationPass = {
    alterResolvedSlots(
        resolvedSlots: Record<string, ResolvedEngineSlot>,
        activeVariants: EngineVariantSelection
    ): Record<string, ResolvedEngineSlot>;
};

/* Builds the pass for one generation. A factory rather than an instance, because the rules
arrive with each call; undefined rules mean the built-in Korean set (EngineAlteration's default). */
export type EngineAlterationPassFactory = (alterationDefinitions?: EngineAlterationDefinition[]) => EngineAlterationPass;

const createKoreanAlterationPass: EngineAlterationPassFactory = (alterationDefinitions) =>
    new EngineAlteration("defaultAlteration", "Alteration pass for generated engine output.", alterationDefinitions);

export class EngineOrchestrator {
    private id: string;
    private notes: string;
    private createAlterationPass: EngineAlterationPassFactory;

    constructor(id: string, notes: string, createAlterationPass: EngineAlterationPassFactory = createKoreanAlterationPass) {
        this.id = id;
        this.notes = notes;
        this.createAlterationPass = createAlterationPass;
    }

    /* Reads the pattern's slots, decides which optional slots are included, picks a morpheme
    for each included slot, runs the alteration pass over the result, and returns everything the
    renderer and the output need. */
    public resolvePattern(
        pattern: EnginePattern,
        morphemes: EngineMorpheme[],
        alterationDefinitions?: EngineAlterationDefinition[],
        lockedSlotMorphemeIds: Record<string, string> = {},
        activeProfile: EngineGenerationProfile | null = null,
        activeVariants: EngineVariantSelection = {},
        random: () => number = Math.random
    ): ResolvedEnginePattern {

        const slots = pattern.getSlots();

        const context: SlotResolutionContext = {
            morphemes,
            lockedSlotMorphemeIds,
            /* Pinning a slot in the practice UI has to pull in whatever that slot depends on,
            or locking a counter would keep reintroducing the quantity-less phrase this
            dependency check exists to prevent. */
            forcedSlotIds: this.getForcedSlotIds(slots, lockedSlotMorphemeIds),
            suppressedSlotIds: this.getSuppressedSlotIds(slots, lockedSlotMorphemeIds),
            reservedMorphemeIdsBySlotId: this.getReservedMorphemeIds(slots, lockedSlotMorphemeIds),
            activeProfile,
            activeVariants,
            random,
            resolvedSlots: {},
            resolvedSlotMorphemeIds: {},
        };

        /* A fold rather than a map: each slot is handed what the slots before it resolved to,
        which is how a linked counter agrees with a noun chosen two iterations earlier and how a
        dependency knows whether its companion made it in. */
        for (const slot of slots) {
            const resolvedSlot = this.resolveSlot(slot, context);

            context.resolvedSlots[slot.getId()] = resolvedSlot;

            /* The id map mirrors the slots holding a morpheme, so literals stay out of it
            without being special-cased here. */
            if (resolvedSlot.morpheme !== null) {
                context.resolvedSlotMorphemeIds[slot.getId()] = resolvedSlot.morpheme.getId();
            }
        }

        const alteredResolvedSlots = this.createAlterationPass(alterationDefinitions)
            .alterResolvedSlots(context.resolvedSlots, activeVariants);

        return {
            englishSlotValues: this.getSlotValues(alteredResolvedSlots, "english"),
            isComplete: this.isPatternComplete(alteredResolvedSlots),
            koreanSlotValues: this.getSlotValues(alteredResolvedSlots, "korean"),
            notes: "Resolved from engine pattern.",
            activeVariants,
            resolvedSlotMorphemeIds: context.resolvedSlotMorphemeIds,
            resolvedSlots: alteredResolvedSlots,
        };
    }

    /* Decides what one slot contributes. Every path out of here produces a resolved slot, so
    the caller only accumulates and never re-derives. */
    private resolveSlot(
        slot: EngineSlot,
        context: SlotResolutionContext
    ): ResolvedEngineSlot {
        /* A slot whose companion was dropped has nothing to attach to, so the dependency is
        settled ahead of everything else, the lock included. Locks are already accounted for:
        forcing a lock's whole requires-chain means a satisfiable lock never fails here. This
        overrides isRequired, because a slot required within a phrase that was itself dropped is
        required only relative to that phrase. */
        if (!this.areSlotDependenciesMet(slot, context.resolvedSlots)) {
            return this.buildExcludedSlot(slot, "dependencyUnmet");
        }

        /* The mirror of the dependency check: a slot can also be ruled out by something that did
        turn up. Pairing an optional slot with a required one excluded by it yields exactly one of
        the two, every time. */
        const excludedBySlotId = slot.getExcludedBySlotId();

        if (
            excludedBySlotId !== null &&
            this.isSlotIncluded(excludedBySlotId, context.resolvedSlots)
        ) {
            return this.buildExcludedSlot(slot, "excludedBySlot");
        }

        /* Pinning this slot means its rival has to stand down, or the lock would silently do
        nothing whenever the rival happened to roll in. */
        if (context.suppressedSlotIds.has(slot.getId())) {
            return this.buildExcludedSlot(slot, "excludedBySlot");
        }

        /* A locked slot keeps the morpheme the practice UI pinned, so it is always included
        even when it is optional. Alteration still runs over every slot afterwards, letting
        particles adapt as unlocked neighbours change. */
        const lockedMorpheme = this.findLockedMorphemeForSlot(
            slot.getId(),
            context.morphemes,
            context.lockedSlotMorphemeIds
        );

        const shouldIncludeSlot =
            lockedMorpheme !== null ||
            context.forcedSlotIds.has(slot.getId()) ||
            this.shouldIncludeSlot(slot, context);

        if (!shouldIncludeSlot) {
            return this.buildExcludedSlot(slot, "notSelected");
        }

        /* A literal carries its own text, so it clears the gates and then stops: there is no
        lexicon lookup and nothing that can fail. */
        if (slot.getIsLiteral()) {
            return {
                slot,
                morpheme: null,
                korean: slot.getLiteralKorean(),
                english: slot.getLiteralEnglish(),
                isIncluded: true,
                needsAlteration: false,
                exclusionReason: null,
            };
        }

        const morpheme = lockedMorpheme ?? this.findMorphemeForSlot(
            slot,
            context.morphemes,
            context
        );

        /* Finding nothing means the slot contributes nothing, so it is recorded as excluded
        rather than as an included slot holding an empty string. That keeps the invariant the
        alteration and dependency passes both lean on: an included morpheme slot always has a
        morpheme behind it. */
        if (morpheme === null) {
            return this.buildExcludedSlot(slot, "noMorphemeFound");
        }

        return {
            slot,
            morpheme,
            korean: morpheme.getKorean(),
            english: morpheme.getEnglish(),
            isIncluded: true,
            needsAlteration: this.shouldSlotNeedAlteration(slot),
            exclusionReason: null,
        };
    }

    /* Read off the resolved slots rather than tracked through the loop. Only a required slot
    that went looking and found nothing counts as a failure: one dropped because its companion
    is absent was required within a phrase that itself left. */
    private isPatternComplete(
        resolvedSlots: Record<string, ResolvedEngineSlot>
    ): boolean {
        return !Object.values(resolvedSlots).some((resolvedSlot) =>
            resolvedSlot.exclusionReason === "noMorphemeFound" &&
            resolvedSlot.slot.getIsRequired()
        );
    }

    private buildExcludedSlot(
        slot: EngineSlot,
        exclusionReason: EngineSlotExclusionReason
    ): ResolvedEngineSlot {
        return {
            slot,
            morpheme: null,
            korean: "",
            english: "",
            isIncluded: false,
            needsAlteration: false,
            exclusionReason,
        };
    }

    /* Checks the slots this one cannot stand without. Both dependencies point at slots
    declared earlier, so they have already resolved by the time this runs; a reference that is
    missing or points forward resolves to nothing and fails closed, matching how an unmatched
    link already behaves. */
    private areSlotDependenciesMet(
        slot: EngineSlot,
        resolvedSlots: Record<string, ResolvedEngineSlot>
    ): boolean {
        const requiresSlotId = slot.getRequiresSlotId();

        if (
            requiresSlotId !== null &&
            !this.isSlotIncluded(requiresSlotId, resolvedSlots)
        ) {
            return false;
        }

        /* A linked slot exists to agree with its partner, so it cannot stand once that
        partner is gone. Without this the link merely failed to find a candidate and left
        behind a slot that called itself included while rendering nothing. */
        const linkedSlotId = slot.getLinkedSlotId();

        if (
            linkedSlotId !== null &&
            !this.isSlotIncluded(linkedSlotId, resolvedSlots)
        ) {
            return false;
        }

        return true;
    }

    private isSlotIncluded(
        slotId: string,
        resolvedSlots: Record<string, ResolvedEngineSlot>
    ): boolean {
        return resolvedSlots[slotId]?.isIncluded === true;
    }

    /* Expands the locked slots into every slot that must come with them, by walking each
    lock's dependencies back to their roots. The visited set both avoids repeat work and stops
    a dependency cycle from looping forever. */
    private getForcedSlotIds(
        slots: EngineSlot[],
        lockedSlotMorphemeIds: Record<string, string>
    ): Set<string> {
        const slotsById = new Map(slots.map((slot) => [slot.getId(), slot]));
        const forcedSlotIds = new Set<string>();
        const pendingSlotIds = Object.keys(lockedSlotMorphemeIds);

        while (pendingSlotIds.length > 0) {
            const slotId = pendingSlotIds.pop() as string;

            if (forcedSlotIds.has(slotId)) {
                continue;
            }

            forcedSlotIds.add(slotId);

            const slot = slotsById.get(slotId);

            if (slot === undefined) {
                continue;
            }

            const dependencySlotIds = [
                slot.getRequiresSlotId(),
                slot.getLinkedSlotId(),
            ].filter((dependencySlotId): dependencySlotId is string =>
                dependencySlotId !== null
            );

            pendingSlotIds.push(...dependencySlotIds);
        }

        return forcedSlotIds;
    }

    /* A lock on a slot that yields to a rival has to remove the rival, or pinning "물 좀 주세요"
    would keep losing to a quantity that rolled in first. */
    private getSuppressedSlotIds(
        slots: EngineSlot[],
        lockedSlotMorphemeIds: Record<string, string>
    ): Set<string> {
        const slotsById = new Map(slots.map((slot) => [slot.getId(), slot]));
        const suppressedSlotIds = new Set<string>();

        for (const lockedSlotId of Object.keys(lockedSlotMorphemeIds)) {
            const excludedBySlotId = slotsById.get(lockedSlotId)?.getExcludedBySlotId() ?? null;

            if (excludedBySlotId !== null) {
                suppressedSlotIds.add(excludedBySlotId);
            }
        }

        return suppressedSlotIds;
    }

    /* The lock-side half of differentFromSlotId. A pinned slot that must differ from an earlier
    one reserves its word, and the earlier slot steers around it when its turn comes. */
    private getReservedMorphemeIds(
        slots: EngineSlot[],
        lockedSlotMorphemeIds: Record<string, string>
    ): Record<string, Set<string>> {
        const reserved: Record<string, Set<string>> = {};

        for (const slot of slots) {
            const differentFromSlotId = slot.getDifferentFromSlotId();
            const lockedMorphemeId = lockedSlotMorphemeIds[slot.getId()];

            if (differentFromSlotId === null || lockedMorphemeId === undefined) {
                continue;
            }

            (reserved[differentFromSlotId] ??= new Set()).add(lockedMorphemeId);
        }

        return reserved;
    }

    /* Everything this slot has to steer around: whatever its differentFrom partner resolved to,
    plus anything a locked later slot reserved. A partner that was dropped leaves nothing to
    differ from, so the constraint simply lapses. */
    private getAvoidedMorphemeIds(
        slot: EngineSlot,
        context: SlotResolutionContext
    ): Set<string> {
        const avoided = new Set(context.reservedMorphemeIdsBySlotId[slot.getId()] ?? []);
        const differentFromSlotId = slot.getDifferentFromSlotId();

        if (differentFromSlotId !== null) {
            const partnerMorphemeId = context.resolvedSlotMorphemeIds[differentFromSlotId];

            if (partnerMorphemeId !== undefined) {
                avoided.add(partnerMorphemeId);
            }
        }

        return avoided;
    }

    /* Decides whether a slot should appear in this generation.
    Required slots always get included. Optional slots use chanceToInclude */
    private shouldIncludeSlot(
        slot: EngineSlot,
        context: SlotResolutionContext
    ): boolean {
        if (slot.getIsRequired()) {
            return true;
        }

        return context.random() < slot.getChanceToInclude();
    }

    private shouldSlotNeedAlteration(
        slot: EngineSlot
    ): boolean {
        return slot.getAlterationDefinitionIds().length > 0;
    }

    /* The side is a parameter rather than a second copy of the function, so the two templates
    can never fall out of step over how a slot's text reaches the renderer. */
    private getSlotValues(
        resolvedSlots: Record<string, ResolvedEngineSlot>,
        side: "korean" | "english"
    ): Record<string, string> {
        return Object.fromEntries(
            Object.entries(resolvedSlots).map(([slotId, resolvedSlot]) =>
                [slotId, resolvedSlot[side]]
            )
        );
    }

    /* Fills a slot, or reports that nothing fits. Selection and the fallback are deliberately
    separate steps: whichever way selection came up empty, an exhausted pool or a link that
    found no agreeing partner, the fallback gets its turn. Folding the two together is what
    previously left a linked slot's fallback unreachable. */
    private findMorphemeForSlot(
        slot: EngineSlot,
        morphemes: EngineMorpheme[],
        context: SlotResolutionContext
    ): EngineMorpheme | null {
        const selectedMorpheme = this.selectMorphemeForSlot(slot, morphemes, context);

        if (selectedMorpheme !== null) {
            return selectedMorpheme;
        }

        return this.findFallbackMorphemeForSlot(slot, morphemes, context);
    }

    /* Draws from the slot's eligible pool, narrowed to the morphemes agreeing with a linked
    partner when the slot declares one. */
    private selectMorphemeForSlot(
        slot: EngineSlot,
        morphemes: EngineMorpheme[],
        context: SlotResolutionContext
    ): EngineMorpheme | null {
        const resolvedSlotMorphemeIds = context.resolvedSlotMorphemeIds;
        const avoidedMorphemeIds = this.getAvoidedMorphemeIds(slot, context);

        const candidates = morphemes.filter((morpheme) =>
            isMorphemeEligibleForSlot(morpheme, slot) &&
            this.isMorphemeAllowedByProfile(morpheme, context) &&
            !avoidedMorphemeIds.has(morpheme.getId())
        );

        const linkedSlotId = slot.getLinkedSlotId();

        if (linkedSlotId === null) {
            return this.pickRandomFrom(candidates, context);
        }

        const linkedMorphemeId = resolvedSlotMorphemeIds[linkedSlotId];

        if (linkedMorphemeId === undefined) {
            return null;
        }

        const linkedMorpheme = this.findMorphemeById(linkedMorphemeId, morphemes);

        if (linkedMorpheme === null) {
            return null;
        }

        /* Agreement is an intersection over the full tag lists, which is only safe because
        counters carry nothing but their *_counter tags. Linking two content words, both of
        which carry semantic tags, would need agreement scoped to a specific tag namespace. */
        return this.pickRandomFrom(
            candidates.filter((candidate) =>
                getSharedTags(candidate.getTags(), linkedMorpheme.getTags()).length > 0
            ),
            context
        );
    }

    /* The escape hatch for a slot whose pool came up empty. Naming a morpheme here is the same
    affirmative statement allowedMorphemeIds makes, so the slot's tag rules do not apply to it
    while the structural constraints still do. */
    private findFallbackMorphemeForSlot(
        slot: EngineSlot,
        morphemes: EngineMorpheme[],
        context: SlotResolutionContext
    ): EngineMorpheme | null {
        const fallbackMorphemeId = slot.getFallbackMorphemeId();

        if (fallbackMorphemeId === null) {
            return null;
        }

        const fallbackMorpheme = this.findMorphemeById(fallbackMorphemeId, morphemes);

        /* The fallback is admitted on structure alone, but not past differentFromSlotId: a
        fallback that repeats the other clause is the exact sentence the field exists to stop. */
        if (
            fallbackMorpheme === null ||
            !doesMorphemeMatchSlotStructure(fallbackMorpheme, slot) ||
            !this.isMorphemeAllowedByProfile(fallbackMorpheme, context) ||
            this.getAvoidedMorphemeIds(slot, context).has(fallbackMorpheme.getId())
        ) {
            return null;
        }

        return fallbackMorpheme;
    }

    /* A profile narrows the pool on top of the slot's own rules, and the rolled speech level
    narrows it again. Absent a profile the engine behaves exactly as it did before. */
    private isMorphemeAllowedByProfile(
        morpheme: EngineMorpheme,
        context: SlotResolutionContext
    ): boolean {
        if (context.activeProfile === null) {
            return true;
        }

        return doesProfileAllowMorpheme(
            context.activeProfile,
            morpheme,
            getSelectedSpeechLevel(context.activeVariants)
        );
    }

    /* Every draw from a pool in this class goes through here, from the generation's own random
    source. */
    private pickRandomFrom<ItemType>(
        items: ItemType[],
        context: SlotResolutionContext
    ): ItemType | null {
        return items[Math.floor(context.random() * items.length)] ?? null;
    }

    /* Returns the morpheme a slot has been pinned to for this generation, or null when the
    slot is unlocked or the pinned morpheme no longer exists. */
    private findLockedMorphemeForSlot(
        slotId: string,
        morphemes: EngineMorpheme[],
        lockedSlotMorphemeIds: Record<string, string>
    ): EngineMorpheme | null {
        const lockedMorphemeId = lockedSlotMorphemeIds[slotId];

        if (lockedMorphemeId === undefined) {
            return null;
        }

        return this.findMorphemeById(lockedMorphemeId, morphemes);
    }

    /* Looks up one specific morpheme by ID. Mainly useful for fallbacks
    like fallbackMorphemeId */
    private findMorphemeById(
        morphemeId: string,
        morphemes: EngineMorpheme[]
    ): EngineMorpheme | null {
        return morphemes.find((morpheme) =>
            morpheme.getId() === morphemeId
        ) ?? null;
    }

}
