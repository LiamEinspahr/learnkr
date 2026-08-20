import { EngineMorpheme } from "../../structure/engine-morpheme/EngineMorpheme";
import { EnginePattern } from "../../structure/engine-pattern/EnginePattern";
import type { EngineSlot } from "../../structure/engine-slot/EngineSlot";

export class EngineOrchestrator {
    private id: string;
    private notes: string;

    constructor(id: string, notes: string) {
        this.id = id;
        this.notes = notes;
    }

    /*Main orchestration method. It will read the pattern’s slots, 
    decide which optional slots are included, pick morphemes for each 
    included slot, and return the resolved values needed by*/
    public resolvePattern(
        pattern: EnginePattern,
        morphemes: EngineMorpheme[]
    ): void {

        const koreanSlotValues: Record<string, string> = {};
        const englishSlotValues: Record<string, string> = {};
        const resolvedSlotMorphemeIds: Record<string, string> = {};

        for (const slot of pattern.getSlots()) {
            const shouldIncludeSlot = this.shouldIncludeSlot(slot);
            console.log(slot.getId(), shouldIncludeSlot);
        }

    }

    /* Decides whether a slot should appear in this generation. 
    Required slots always get included. Optional slots use chanceToInclude */   
    private shouldIncludeSlot(
        slot: EngineSlot
    ): boolean {
        if (slot.getIsRequired()) {
            return true;
        }

        return Math.random() < slot.getChanceToInclude();
    }

    /* Finds the best morpheme for a specific slot. It will filter by category, 
    enabled status, allowed tags, blocked tags, and eventually linked slot logic 
    like counters. */
    private findMorphemeForSlot(
        slot: EngineSlot,
        morphemes: EngineMorpheme[],
        resolvedSlotMorphemeIds: Record<string, string>
    ): EngineMorpheme | null {
        // later
        void slot;
        void morphemes;
        void resolvedSlotMorphemeIds;
        return null;
    }

    /* Looks up one specific morpheme by ID. Mainly useful for fallbacks 
    like fallbackMorphemeId */
    private findMorphemeById(
        morphemeId: string,
        morphemes: EngineMorpheme[]
    ): EngineMorpheme | null {
        // later
        void morphemeId;
        void morphemes;
        return null;
    }

    /* Compares two tag lists and returns the tags they have in common. 
    Useful for compatibility checks, especially things like countedNoun 
    and counterClassifier. */
    private getSharedTags(
        firstTags: string[],
        secondTags: string[]
    ): string[] {
        // later
        void firstTags;
        void secondTags;
        return [];
    }

}
