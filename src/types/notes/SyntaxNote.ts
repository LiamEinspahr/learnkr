import type { BaseNote } from "./BaseNote";

export type SyntaxNote = BaseNote & {
  type: "syntax";
  structure: string;
  meaning: string;
  medium: "written" | "spoken" | "both";
  honorificLevels: string[];
  usages: string[];
  examples: string[];
};