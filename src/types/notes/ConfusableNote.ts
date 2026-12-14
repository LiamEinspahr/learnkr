import type { BaseNote } from "./BaseNote";

// 헷갈리는 말: words that are easy to mix up, e.g. 다르다 vs 틀리다.
export type ConfusableNote = BaseNote & {
  type: "confusable";
  words: string[];
  meaning: string;
  differences: string[];
  examples: string[];
};
