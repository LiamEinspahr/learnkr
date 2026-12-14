import type { CounterNote } from "../../../types/notes/CounterNote";
import type { Note } from "../../../types/notes/Note";
import type { NoteType } from "../../../types/notes/NoteType";
import type { SoundShapeNote } from "../../../types/notes/SoundShapeNote";

const NOTE_TYPE_LABELS: Record<NoteType, string> = {
  abbreviation: "Abbreviation",
  conjugation: "Conjugation",
  hanja: "Hanja",
  idiom: "Idiom",
  particle: "Particle",
  vernacular: "Vernacular",
  syntax: "Syntax",
  sentenceFrame: "Sentence Frame (문형)",
  confusable: "Confusables (헷갈리는 말)",
  honorificVocab: "Honorific Vocab (높임말)",
  counter: "Counter (단위 명사)",
  soundShape: "Sound & Shape (의성어·의태어)",
};

// Display order for the filter row and the note type dropdowns.
export const NOTE_TYPES: NoteType[] = [
  "abbreviation",
  "conjugation",
  "hanja",
  "idiom",
  "particle",
  "vernacular",
  "syntax",
  "sentenceFrame",
  "confusable",
  "honorificVocab",
  "counter",
  "soundShape",
];

export function formatNoteType(type: NoteType): string {
  return NOTE_TYPE_LABELS[type];
}

export const NUMBER_SYSTEM_LABELS: Record<CounterNote["numberSystem"], string> = {
  native: "Native (한·두·세)",
  sino: "Sino-Korean (일·이·삼)",
  both: "Both",
};

export const SOUND_SHAPE_KIND_LABELS: Record<SoundShapeNote["kind"], string> = {
  sound: "Sound (의성어)",
  shape: "Shape / Motion (의태어)",
  both: "Both",
};

// The headline text of a note: what the card shows and search matches.
// Fields are read defensively because notes come straight from Firestore.
export function getNoteDisplayText(note: Note): string {
  switch (note.type) {
    case "abbreviation":
    case "conjugation":
    case "idiom":
    case "vernacular":
    case "soundShape":
      return note.text ?? "";
    case "hanja":
      return note.character ?? "";
    case "particle":
      return note.particle ?? "";
    case "syntax":
      return note.structure ?? "";
    case "sentenceFrame":
      return note.frame ?? "";
    case "confusable":
      return (note.words ?? []).join(" vs ");
    case "honorificVocab":
      return [note.plain, note.honorific, note.humble]
        .filter(Boolean)
        .join(" / ");
    case "counter":
      return note.counter ?? "";
    default:
      return "";
  }
}

// Medium and honorific levels only apply to expressions you'd say or write
// in a register; the reference-style types leave them out.
export function usesRegisterFields(type: NoteType): boolean {
  switch (type) {
    case "hanja":
    case "confusable":
    case "honorificVocab":
    case "counter":
    case "soundShape":
      return false;
    default:
      return true;
  }
}

export function getPrimaryFieldLabel(type: NoteType): string {
  switch (type) {
    case "abbreviation":
      return "Abbreviation";
    case "conjugation":
      return "Conjugation";
    case "hanja":
      return "Hanja Character";
    case "idiom":
      return "Idiom";
    case "particle":
      return "Particle";
    case "vernacular":
      return "Vernacular";
    case "syntax":
      return "Syntax / Structure";
    case "sentenceFrame":
      return "Sentence Frame";
    case "confusable":
      return "Words (comma separated)";
    case "honorificVocab":
      return "Plain Form";
    case "counter":
      return "Counter";
    case "soundShape":
      return "Word";
  }
}

export function getPrimaryFieldPlaceholder(type: NoteType): string | undefined {
  switch (type) {
    case "sentenceFrame":
      return "N이/가 V-(으)ㄹ 수 있다";
    case "confusable":
      return "다르다, 틀리다";
    case "honorificVocab":
      return "먹다";
    case "counter":
      return "마리";
    case "soundShape":
      return "반짝반짝";
    default:
      return undefined;
  }
}

export function getMeaningLabel(type: NoteType): string {
  return type === "counter" ? "What It Counts" : "Meaning";
}

export function getMeaningPlaceholder(type: NoteType): string | undefined {
  switch (type) {
    case "confusable":
      return "different vs. wrong";
    case "honorificVocab":
      return "to eat";
    case "counter":
      return "animals";
    case "soundShape":
      return "twinkling, sparkling";
    default:
      return undefined;
  }
}
