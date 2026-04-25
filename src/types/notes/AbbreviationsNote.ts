import type { BaseNote } from "./BaseNote";

export type AbbreviationNote = BaseNote & {
  type: "abbreviation";
  text: string;
  expandedParts: string[];
  meaning: string;
  medium: "written" | "spoken" | "both";
  honorificLevels: string[];
  example: string;
};