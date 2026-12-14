import type { BaseNote } from "./BaseNote";

// 문형: a reusable sentence pattern with slots, e.g. "N이/가 V-(으)ㄹ 수 있다".
export type SentenceFrameNote = BaseNote & {
  type: "sentenceFrame";
  frame: string;
  meaning: string;
  medium: "written" | "spoken" | "both";
  honorificLevels: string[];
  usages: string[];
  examples: string[];
};
