import type { BaseNote } from "./BaseNote";

// 헷갈리는 말: words that sound or look alike, e.g. 안 vs 않, 되 vs 돼.
// Words that mean similar things go in CompareNote instead.
export type ConfusableNote = BaseNote & {
  type: "confusable";
  words: string[];
  meaning: string;
  differences: string[];
  examples: string[];
};
