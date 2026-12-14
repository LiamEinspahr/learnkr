import type { BaseNote } from "./BaseNote";

// 높임말: a word's plain, honorific (높임) and humble (겸양) forms,
// e.g. 먹다 → 드시다, 묻다 → 여쭙다. Either special form may be empty.
export type HonorificVocabNote = BaseNote & {
  type: "honorificVocab";
  plain: string;
  honorific: string;
  humble: string;
  meaning: string;
  examples: string[];
  notes: string[];
};
