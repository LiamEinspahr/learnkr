import type { BaseNote } from "./BaseNote";

export type ParticleNote = BaseNote & {
  examples: string[];
  honorificLevels: string[];
  meaning: string;
  medium: "written" | "spoken" | "both";
  particle: string;
  type: "particle";
  usages: string[]; // instead of usage1–5
};