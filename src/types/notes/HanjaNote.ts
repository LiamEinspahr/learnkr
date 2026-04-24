import type { BaseNote } from "./BaseNote";

export type HanjaNote = BaseNote & {
  type: "hanja";
  character: string;
  meaning: string;
  koreanReading: string;
  examples: string[];
};