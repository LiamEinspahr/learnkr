import type { AbbreviationNote } from "./AbbreviationsNote";
import type { ConjugationNote } from "./ConjugationNote";
import type { HanjaNote } from "./HanjaNote";
import type { IdiomNote } from "./IdiomNote";
import type { ParticleNote } from "./ParticleNote";
import type { SyntaxNote } from "./SyntaxNote";
import type { VernacularNote } from "./VernacularNote";

export type Note =
  | AbbreviationNote
  | ConjugationNote
  | HanjaNote
  | IdiomNote
  | ParticleNote
  | VernacularNote
  | SyntaxNote;