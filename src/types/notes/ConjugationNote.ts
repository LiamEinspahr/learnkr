import type { BaseNote } from "./BaseNote";

export type ConjugationNote = BaseNote & {
  examples: string[];
  honorificLevels: string[];
  meaning: string;
  medium: "written" | "spoken" | "both";
  nuances: string[];
  text: string;
  type: "conjugation";
  usage: string;
};