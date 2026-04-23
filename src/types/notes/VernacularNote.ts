import type { BaseNote } from "./BaseNote";

export type VernacularNote = BaseNote & {
  type: "vernacular";
  text: string;
  meaning: string;
  medium: "written" | "spoken" | "both";
  honorificLevels: string[];
  region?: string;
  examples: string[];
};