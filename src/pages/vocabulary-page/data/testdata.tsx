import type { VocabWord } from "../../../types/VocabWord";

export const testVocabWords: VocabWord[] = [
  {
    id: 1,
    korean: "안녕하세요",
    english: "hello",
    lastReviewed: new Date(),
    lastModified: new Date(),
    nuance: "greeting",
    extraNotes: "formal setting",
  },
  {
    id: 2,
    korean: "잘 자",
    english: "good night",
    lastReviewed: null,
    lastModified: new Date(),
    nuance: "greeting",
    extraNotes: "",
  },
  {
    id: 3,
    korean: "좋은 꿈꿔요",
    english: "sweet dreams",
    lastReviewed: null,
    lastModified: new Date(),
    nuance: "",
    extraNotes: "",
  },
];
