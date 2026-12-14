import type { BaseNote } from "./BaseNote";

export type CompareEntry = {
  word: string;
  meaning: string;
  nuance: string;
  example: string;
};

// 비교: words with similar meanings that are used differently,
// e.g. 보다 / 쳐다보다 / 바라보다. One entry per word, as many as needed.
export type CompareNote = BaseNote & {
  type: "compare";
  meaning: string; // the idea the words share, e.g. "to look"
  entries: CompareEntry[];
  keyDifference: string;
};
