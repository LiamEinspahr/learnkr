import type { BaseNote } from "./BaseNote";

export type IdiomNote = BaseNote & {
  type: "idiom";
  text: string;
  meaning: string;
  medium: "written" | "spoken" | "both";
  honorificLevels: string[];
  examples: string[];
  englishEquivalent?: string;
  notes: string[];
  usage: string;
};