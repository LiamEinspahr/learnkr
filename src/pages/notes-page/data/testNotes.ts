import type { Note } from "../../../types/notes/Note";

export const testNotes: Note[] = [
  // =====================
  // ABBREVIATIONS
  // =====================
  {
    id: 1,
    type: "abbreviation",
    tags: ["casual", "texting"],
    lastModified: new Date(),

    text: "ㄱㅅ",
    expandedParts: ["감사"],
    meaning: "thanks",
    medium: "written",
    honorificLevels: ["casual"],
    example: "도와줘서 ㄱㅅ",
  },
  {
    id: 2,
    type: "abbreviation",
    tags: ["internet", "casual"],
    lastModified: new Date(),

    text: "ㅇㅋ",
    expandedParts: ["오케이"],
    meaning: "okay",
    medium: "both",
    honorificLevels: ["casual"],
    example: "ㅇㅋ 그럼 나중에 보자",
  },

  // =====================
  // CONJUGATION
  // =====================
  {
    id: 3,
    type: "conjugation",
    tags: ["grammar"],
    lastModified: new Date(),

    text: "-고 있다",
    meaning: "currently doing (progressive)",
    medium: "both",
    honorificLevels: ["all"],
    examples: ["공부하고 있어요", "밥 먹고 있어"],
    nuances: ["emphasizes ongoing action"],
    usage: "Used to describe actions in progress",
  },
  {
    id: 4,
    type: "conjugation",
    tags: ["grammar"],
    lastModified: new Date(),

    text: "-아/어 보다",
    meaning: "to try doing something",
    medium: "both",
    honorificLevels: ["all"],
    examples: ["먹어 봤어요", "해 봐"],
    nuances: ["implies experience"],
    usage: "Used when trying something new or unfamiliar",
  },

  // =====================
  // IDIOMS
  // =====================
  {
    id: 5,
    type: "idiom",
    tags: ["idiom"],
    lastModified: new Date(),

    text: "눈이 높다",
    meaning: "to have high standards",
    medium: "both",
    honorificLevels: ["all"],
    examples: ["그 사람은 눈이 높아"],
    englishEquivalent: "picky / high standards",
    notes: ["often used in dating context"],
    usage: "Used to describe someone who is hard to please",
  },
  {
    id: 6,
    type: "idiom",
    tags: ["idiom"],
    lastModified: new Date(),

    text: "발이 넓다",
    meaning: "to have many connections",
    medium: "both",
    honorificLevels: ["all"],
    examples: ["그 사람은 발이 넓어"],
    englishEquivalent: "well-connected",
    notes: [],
    usage: "Used for socially connected people",
  },

  // =====================
  // PARTICLES
  // =====================
  {
    id: 7,
    type: "particle",
    tags: ["grammar"],
    lastModified: new Date(),
    meaning: "hi",

    particle: "은/는",
    usages: [
      "topic marker",
      "contrast",
      "emphasis",
    ],
    medium: "both",
    examples: ["저는 학생이에요", "이건 좋아요"],
    honorificLevels: ["all"],
  },
  {
    id: 8,
    type: "particle",
    tags: ["grammar"],
    lastModified: new Date(),
    meaning: "hi",

    particle: "이/가",
    usages: [
      "subject marker",
      "new information",
    ],
    medium: "both",
    examples: ["비가 와요", "고양이가 있어요"],
    honorificLevels: ["all"],
  },

  // =====================
  // VERNACULAR (SLANG)
  // =====================
  {
    id: 9,
    type: "vernacular",
    tags: ["slang"],
    lastModified: new Date(),

    text: "헐",
    meaning: "no way / omg",
    medium: "spoken",
    honorificLevels: ["casual"],
    region: "Korea",
    examples: ["헐 진짜야?"],
  },
  {
    id: 10,
    type: "vernacular",
    tags: ["slang"],
    lastModified: new Date(),

    text: "대박",
    meaning: "awesome / amazing",
    medium: "both",
    honorificLevels: ["casual"],
    region: "Korea",
    examples: ["대박이다!", "이거 대박이야"],
  },

  // =====================
  // SYNTAX
  // =====================
  {
    id: 11,
    type: "syntax",
    tags: ["grammar"],
    lastModified: new Date(),

    structure: "Noun + 도",
    meaning: "also / too",
    medium: "both",
    honorificLevels: ["all"],
    usages: ["adding additional subjects"],
    examples: ["저도 갈게요", "나도 먹을래"],
  },
  {
    id: 12,
    type: "syntax",
    tags: ["grammar", "weewooweewoo"],
    lastModified: new Date(),

    structure: "Verb + 지 않다",
    meaning: "negation (do not)",
    medium: "both",
    honorificLevels: ["all"],
    usages: ["formal negation"],
    examples: ["가지 않아요", "먹지 않는다"],
  },

  {
  id: 13,
  type: "hanja",
  tags: ["hanja", "vocabulary"],
  lastModified: new Date(),

  character: "學",
  meaning: "study / learning",
  koreanReading: "학",
  examples: ["학생", "학교", "학습"],
},
{
  id: 14,
  type: "hanja",
  tags: ["hanja", "vocabulary"],
  lastModified: new Date(),

  character: "食",
  meaning: "eat / food",
  koreanReading: "식",
  examples: ["식사", "음식", "식당"],
},
];