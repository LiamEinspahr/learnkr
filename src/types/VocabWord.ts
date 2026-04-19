import type { HonorificLevel } from "./HonorificLevel";
import type { ProficiencyLevel } from "./ProficiencyLevel";

export type VocabWord = {
    english: string;
    extraNotes: string;
    honorificLevels: HonorificLevel[];
    id: number;
    korean: string;
    lastModified: Date;
    lastReviewed: Date;
    level: ProficiencyLevel,
    needsReview: boolean;
    nuance: string;
}