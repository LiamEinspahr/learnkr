import type { BaseNote } from "./BaseNote";

// 단위 명사: a counter and the numbers it takes, e.g. 마리 (animals, 한/두/세).
export type CounterNote = BaseNote & {
  type: "counter";
  counter: string;
  meaning: string; // what it counts
  numberSystem: "native" | "sino" | "both";
  examples: string[];
  notes: string[];
};
