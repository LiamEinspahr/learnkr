import type { AbbreviationNote } from "./AbbreviationsNote";
import type { ConfusableNote } from "./ConfusableNote";
import type { CompareNote } from "./CompareNote";
import type { ConjugationNote } from "./ConjugationNote";
import type { CounterNote } from "./CounterNote";
import type { HanjaNote } from "./HanjaNote";
import type { HonorificVocabNote } from "./HonorificVocabNote";
import type { IdiomNote } from "./IdiomNote";
import type { ParticleNote } from "./ParticleNote";
import type { SentenceFrameNote } from "./SentenceFrameNote";
import type { SoundShapeNote } from "./SoundShapeNote";
import type { SyntaxNote } from "./SyntaxNote";
import type { VernacularNote } from "./VernacularNote";

export type Note =
  | AbbreviationNote
  | ConjugationNote
  | HanjaNote
  | IdiomNote
  | ParticleNote
  | VernacularNote
  | SyntaxNote
  | SentenceFrameNote
  | ConfusableNote
  | HonorificVocabNote
  | CounterNote
  | SoundShapeNote
  | CompareNote;
