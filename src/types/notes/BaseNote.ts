import type { NoteType } from "./NoteType";

export type BaseNote = {
  id: number;
  type: NoteType;
  tags?: string[];
  lastModified: Date;
};