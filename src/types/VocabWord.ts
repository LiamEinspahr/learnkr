import type { HonorificLevel } from "./HonorificLevel";
import type { ProficiencyLevel } from "./ProficiencyLevel";

export type VocabPartOfSpeech =
    | "noun"
    | "verb"
    | "adjective"
    | "adverb"
    | "pronoun"
    | "determiner"
    | "particle"
    | "pattern"
    | "phrase"
    | "unknown";

export type VocabSentenceRole =
    | "subject"
    | "object"
    | "predicate"
    | "modifier"
    | "time"
    | "place"
    | "connector"
    | "request-item"
    | "comparison-target"
    | "none";

export type VocabSource = "legacy-import" | "manual" | "screenshot" | "generated";

export type VocabModifierKind =
    | "degree"
    | "quantifier"
    | "frequency"
    | "pronoun"
    | "time";

export type VocabVerbType =
    | "transitive"
    | "intransitive"
    | "descriptive"
    | "hada"
    | "existence"
    | "copula"
    | "auxiliary"
    | "unknown";

export type VocabEnglishPlacement =
    | "before-main-verb"
    | "after-subject"
    | "before-noun"
    | "sentence-front"
    | "sentence-end"
    | "predicate"
    | "none";

export type VocabUsageProfile = {
    canBeSubject: boolean;
    canBeObject: boolean;
    canTakeObjectParticle: boolean;
    naturalAsRequestItem: boolean;
    naturalWithExistence: boolean;
};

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
    partOfSpeech?: VocabPartOfSpeech;
    sentenceRole?: VocabSentenceRole;
    tags?: string[];
    semanticTags?: string[];
    objectTags?: string[];
    verbType?: VocabVerbType;
    naturalWith?: string[];
    allowedWith?: string[];
    blockedPatterns?: string[];
    naturalPatterns?: string[];
    englishPlacement?: VocabEnglishPlacement;
    usageProfile?: VocabUsageProfile;
    source?: VocabSource;
    isPatternPiece?: boolean;
    modifierKind?: VocabModifierKind;
}
