import type { BaseNote } from "./BaseNote";

// 의성어·의태어: words that imitate a sound (꼬르륵) or a look or motion (반짝반짝).
export type SoundShapeNote = BaseNote & {
  type: "soundShape";
  text: string;
  kind: "sound" | "shape" | "both";
  meaning: string;
  examples: string[];
  relatedForms: string[]; // e.g. 번쩍번쩍 (bigger flash), 반짝이다 (verb)
};
