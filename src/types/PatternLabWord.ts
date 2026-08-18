export type PatternLabWordKind =
  | "subject"
  | "noun"
  | "action"
  | "adjective"
  | "extra"
  | "place"
  | "decoy";

export type PatternLabExtraKind =
  | "time"
  | "frequency"
  | "degree"
  | "quantifier"
  | "pronoun"
  | "direction";

export type PatternLabNounType =
  | "person"
  | "place"
  | "thing"
  | "food"
  | "drink"
  | "activity"
  | "time"
  | "abstract"
  | "transportation"
  | "media"
  | "language"
  | "money"
  | "health"
  | "weather";

export type PatternLabActionFrame =
  | "transitive"
  | "intransitive"
  | "fixed-subject"
  | "fixed-object"
  | "motion"
  | "weather";

export type PatternLabActionForms = {
  present: string;
  past: string;
  politeStem: string;
  stem: string;
  lForm: string;
  pastModifier: string;
  presentModifier: string;
  ifForm: string;
  command: string;
};

export type PatternLabAdjectiveForms = {
  present: string;
  past: string;
  exclaim: string;
  right: string;
  futureGuess: string;
  connective: string;
  since: string;
  but: string;
  ifForm: string;
  background: string;
  becauseYouSee: string;
  asYouKnow: string;
  evenIf: string;
  looks: string;
  became: string;
  apparently: string;
};

export type PatternLabWord = {
  id: string;
  kind: PatternLabWordKind;
  korean: string;
  english: string;
  englishPast?: string;
  englishGerund?: string;
  tags: string[];
  enabled: boolean;
  source?: "seed" | "manual" | "vocab-promoted";
  safePatterns?: number[];
  blockedPatterns?: number[];
  nounType?: PatternLabNounType;
  comparableGroup?: string;
  canPossess?: boolean;
  actionFrame?: PatternLabActionFrame;
  safeActionIds?: string[];
  blockedActionIds?: string[];
  safeAdjectiveIds?: string[];
  blockedAdjectiveIds?: string[];
  safeObjectNounIds?: string[];
  blockedObjectNounIds?: string[];
  safeSubjectNounIds?: string[];
  blockedSubjectNounIds?: string[];
  objectTags?: string[];
  subjectTags?: string[];
  extraKind?: PatternLabExtraKind;
  tenseTags?: ("present" | "past" | "future")[];
  identityNoun?: boolean;
  naturalAsRequestItem?: boolean;
  noObject?: boolean;
  fixedSubjectKorean?: string;
  fixedSubjectEnglish?: string;
  objectParticleForm?: string;
  subjectParticleForm?: string;
  topicParticleForm?: string;
  /** Legacy field kept so old saved rows can still be read. */
  koreanWithParticle?: string;
  forms?: PatternLabActionForms | PatternLabAdjectiveForms;
  createdAt?: Date;
  lastModified?: Date;
};
