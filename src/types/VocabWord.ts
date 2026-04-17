import type { HonorificLevel } from "./HonorificLevel";

export type VocabWord = {
    english: string;
    extraNotes: string[];
    honorificLevels: HonorificLevel[];
    id: number;
    korean: string;
    lastModified: Date;
    lastReviewed: Date;
    needsReview: boolean;
    nuance: string[];
}