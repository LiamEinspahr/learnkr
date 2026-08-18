import fs from "node:fs";
import path from "node:path";
import admin from "firebase-admin";

const USER_ID = "Ti8YmHPI2CVHiUs8o6pzWVG5Lfs1";
const SERVICE_ACCOUNT_FILE = "serviceAccountKey.json";
const REPORT_FILE = "scripts/vocab-metadata-preview.json";
const DEFAULT_LEVEL = "beginner 1";

const commit = process.argv.includes("--commit");

const screenshotEntries = [
  { korean: "진짜", english: "really; seriously; actually true", partOfSpeech: "adverb", modifierKind: "degree", tags: ["degree", "spoken", "emphasis"] },
  { korean: "무척", english: "extremely; to an exceptional degree", partOfSpeech: "adverb", modifierKind: "degree", tags: ["degree", "emphasis"] },
  { korean: "정말", english: "really; truly; sincerely", partOfSpeech: "adverb", modifierKind: "degree", tags: ["degree", "emphasis"] },
  { korean: "되게", english: "really; very, casual intensifier", partOfSpeech: "adverb", modifierKind: "degree", tags: ["degree", "casual"] },
  { korean: "꽤", english: "quite; fairly; rather", partOfSpeech: "adverb", modifierKind: "degree", tags: ["degree"] },
  { korean: "상당히", english: "quite; fairly; to a considerable degree", partOfSpeech: "adverb", modifierKind: "degree", tags: ["degree"] },
  { korean: "약간", english: "slightly; somewhat", partOfSpeech: "adverb", modifierKind: "degree", tags: ["degree"] },
  { korean: "조금", english: "a little; a bit", partOfSpeech: "adverb", modifierKind: "degree", tags: ["degree", "quantifier"] },
  { korean: "너무", english: "very; too much", partOfSpeech: "adverb", modifierKind: "degree", tags: ["degree"] },
  { korean: "아주", english: "very", partOfSpeech: "adverb", modifierKind: "degree", tags: ["degree"] },
  { korean: "매우", english: "very; extremely", partOfSpeech: "adverb", modifierKind: "degree", tags: ["degree"] },

  { korean: "기껏해야", english: "at most; no more than", partOfSpeech: "adverb", modifierKind: "quantifier", tags: ["quantifier", "limit"] },
  { korean: "적어도", english: "at least", partOfSpeech: "adverb", modifierKind: "quantifier", tags: ["quantifier", "minimum"] },
  { korean: "둘 다 아니다", english: "neither; not both", partOfSpeech: "phrase", modifierKind: "quantifier", tags: ["quantifier", "negative"] },
  { korean: "어느 것이나", english: "either one; any one", partOfSpeech: "pronoun", modifierKind: "quantifier", tags: ["quantifier", "choice"] },
  { korean: "둘 다", english: "both", partOfSpeech: "phrase", modifierKind: "quantifier", tags: ["quantifier"] },
  { korean: "각각", english: "each; respectively", partOfSpeech: "adverb", modifierKind: "quantifier", tags: ["quantifier"] },
  { korean: "덜", english: "less", partOfSpeech: "adverb", modifierKind: "quantifier", tags: ["comparison", "quantifier"] },
  { korean: "더", english: "more", partOfSpeech: "adverb", modifierKind: "quantifier", tags: ["comparison", "quantifier"] },
  { korean: "몇몇", english: "some; a few", partOfSpeech: "determiner", modifierKind: "quantifier", tags: ["quantifier"] },
  { korean: "여러", english: "several; various", partOfSpeech: "determiner", modifierKind: "quantifier", tags: ["quantifier"] },
  { korean: "충분한", english: "enough; sufficient", partOfSpeech: "determiner", modifierKind: "quantifier", tags: ["quantifier"] },
  { korean: "많이", english: "a lot; much", partOfSpeech: "adverb", modifierKind: "quantifier", tags: ["quantifier", "degree"] },
  { korean: "많은", english: "many; much", partOfSpeech: "determiner", modifierKind: "quantifier", tags: ["quantifier"] },
  { korean: "거의", english: "almost; nearly", partOfSpeech: "adverb", modifierKind: "quantifier", tags: ["quantifier", "frequency"] },
  { korean: "대부분", english: "most; mostly", partOfSpeech: "noun", modifierKind: "quantifier", tags: ["quantifier"] },
  { korean: "전체", english: "the whole; the entire", partOfSpeech: "noun", modifierKind: "quantifier", tags: ["quantifier"] },
  { korean: "모든", english: "all; every", partOfSpeech: "determiner", modifierKind: "quantifier", tags: ["quantifier"] },

  { korean: "늘", english: "always, conversational", partOfSpeech: "adverb", modifierKind: "frequency", tags: ["frequency"] },
  { korean: "주로", english: "mainly; mostly; primarily", partOfSpeech: "adverb", modifierKind: "frequency", tags: ["frequency"] },
  { korean: "종종", english: "from time to time", partOfSpeech: "adverb", modifierKind: "frequency", tags: ["frequency"] },
  { korean: "절대", english: "never; absolutely", partOfSpeech: "adverb", modifierKind: "frequency", tags: ["frequency", "negative"] },
  { korean: "별로", english: "not really", partOfSpeech: "adverb", modifierKind: "frequency", tags: ["frequency", "negative"] },
  { korean: "전혀", english: "not at all", partOfSpeech: "adverb", modifierKind: "frequency", tags: ["frequency", "negative"] },
  { korean: "요즘", english: "recently; these days", partOfSpeech: "adverb", modifierKind: "time", tags: ["time", "frequency"] },
  { korean: "매일", english: "every day", partOfSpeech: "adverb", modifierKind: "frequency", tags: ["time", "frequency"] },
  { korean: "매주", english: "every week", partOfSpeech: "adverb", modifierKind: "frequency", tags: ["time", "frequency"] },
  { korean: "매달", english: "every month", partOfSpeech: "adverb", modifierKind: "frequency", tags: ["time", "frequency"] },
  { korean: "매년", english: "every year", partOfSpeech: "adverb", modifierKind: "frequency", tags: ["time", "frequency"] },
  { korean: "자주", english: "often; frequently", partOfSpeech: "adverb", modifierKind: "frequency", tags: ["frequency"] },
  { korean: "보통", english: "usually; normally; generally", partOfSpeech: "adverb", modifierKind: "frequency", tags: ["frequency"] },
  { korean: "가끔", english: "sometimes", partOfSpeech: "adverb", modifierKind: "frequency", tags: ["frequency"] },
  { korean: "항상", english: "always", partOfSpeech: "adverb", modifierKind: "frequency", tags: ["frequency"] },

  { korean: "그녀들", english: "those girls; they, feminine", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["pronoun", "people"] },
  { korean: "그들", english: "those guys; they", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["pronoun", "people"] },
  { korean: "그분들", english: "they, polite", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["pronoun", "people", "polite"] },
  { korean: "그분", english: "he or she, polite", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["pronoun", "person", "polite"] },
  { korean: "걔", english: "he or she, casual", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["pronoun", "person", "casual"] },
  { korean: "그 사람", english: "he or she, casual", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["pronoun", "person"] },
  { korean: "너희", english: "you all; you guys", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["pronoun", "people", "casual"] },
  { korean: "당신들", english: "you all; you guys", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["pronoun", "people"] },
  { korean: "우리", english: "we", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["pronoun", "people"] },
  { korean: "저희", english: "we, polite/humble", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["pronoun", "people", "polite"] },
  { korean: "당신", english: "you, polite", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["pronoun", "person", "polite"] },
  { korean: "너", english: "you, casual", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["pronoun", "person", "casual"] },
  { korean: "저", english: "I, polite", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["pronoun", "person", "polite"] },
  { korean: "나", english: "I, casual", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["pronoun", "person", "casual"] },
  { korean: "아무 때도", english: "no time", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["indefinite", "negative", "time"] },
  { korean: "아무것도", english: "nothing", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["indefinite", "negative", "thing"] },
  { korean: "아무 데도", english: "no place; nowhere", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["indefinite", "negative", "place"] },
  { korean: "아무도", english: "no person; no one", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["indefinite", "negative", "person"] },
  { korean: "항상", english: "every time; always", partOfSpeech: "adverb", modifierKind: "frequency", tags: ["frequency", "time"] },
  { korean: "매번", english: "every time", partOfSpeech: "adverb", modifierKind: "frequency", tags: ["frequency", "time"] },
  { korean: "무엇이나", english: "everything; anything", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["indefinite", "thing"] },
  { korean: "어디나", english: "everywhere", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["indefinite", "place"] },
  { korean: "누구나", english: "everyone; anybody", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["indefinite", "person"] },
  { korean: "언제든지", english: "anytime; whenever", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["free-choice", "time"] },
  { korean: "뭐든지", english: "anything; whatever", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["free-choice", "thing"] },
  { korean: "무엇이든지", english: "anything; whatever", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["free-choice", "thing"] },
  { korean: "어디든지", english: "anywhere; wherever", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["free-choice", "place"] },
  { korean: "누구든지", english: "anyone; whoever", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["free-choice", "person"] },
  { korean: "언젠가", english: "sometime; unspecified time", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["unspecified", "time"] },
  { korean: "무엇인가", english: "something; unspecified thing", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["unspecified", "thing"] },
  { korean: "어딘가", english: "someplace; unspecified place", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["unspecified", "place"] },
  { korean: "누군가", english: "someone; unspecified person", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["unspecified", "person"] },
  { korean: "어떤 때", english: "a certain time", partOfSpeech: "phrase", modifierKind: "pronoun", tags: ["specific", "time"] },
  { korean: "어떤 곳", english: "a certain place", partOfSpeech: "phrase", modifierKind: "pronoun", tags: ["specific", "place"] },
  { korean: "어떤 것", english: "a certain thing", partOfSpeech: "phrase", modifierKind: "pronoun", tags: ["specific", "thing"] },
  { korean: "어떤 사람", english: "a certain person", partOfSpeech: "phrase", modifierKind: "pronoun", tags: ["specific", "person"] },
  { korean: "어떤", english: "a certain; specific but unidentified", partOfSpeech: "determiner", modifierKind: "pronoun", tags: ["specific"] },
  { korean: "모든 것", english: "everything; all things", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["all", "thing"] },
  { korean: "모든 곳", english: "every place; all places", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["all", "place"] },
  { korean: "모든 사람", english: "every person; all people", partOfSpeech: "pronoun", modifierKind: "pronoun", tags: ["all", "person"] },

  { korean: "모레", english: "day after tomorrow", partOfSpeech: "adverb", modifierKind: "time", tags: ["time", "future"] },
  { korean: "그저께", english: "day before yesterday", partOfSpeech: "adverb", modifierKind: "time", tags: ["time", "past"] },
  { korean: "나중에", english: "later", partOfSpeech: "adverb", modifierKind: "time", tags: ["time", "future"] },
  { korean: "전에", english: "before", partOfSpeech: "adverb", modifierKind: "time", tags: ["time", "past"] },
  { korean: "최근에", english: "recently", partOfSpeech: "adverb", modifierKind: "time", tags: ["time", "past"] },
  { korean: "아직", english: "still; yet", partOfSpeech: "adverb", modifierKind: "time", tags: ["time"] },
  { korean: "벌써", english: "already, unexpectedly", partOfSpeech: "adverb", modifierKind: "time", tags: ["time", "past"] },
  { korean: "이미", english: "already", partOfSpeech: "adverb", modifierKind: "time", tags: ["time", "past"] },
  { korean: "바로", english: "immediately; right away", partOfSpeech: "adverb", modifierKind: "time", tags: ["time"] },
  { korean: "곧", english: "soon", partOfSpeech: "adverb", modifierKind: "time", tags: ["time", "future"] },
  { korean: "아까", english: "earlier; a little while ago", partOfSpeech: "adverb", modifierKind: "time", tags: ["time", "past"] },
  { korean: "방금", english: "just now", partOfSpeech: "adverb", modifierKind: "time", tags: ["time", "past"] },
  { korean: "지금 바로", english: "right now; immediately", partOfSpeech: "adverb", modifierKind: "time", tags: ["time", "present"] },
  { korean: "지금", english: "now", partOfSpeech: "adverb", modifierKind: "time", tags: ["time", "present"] },
];

const tagRules = [
  { tags: ["food"], terms: ["food", "meal", "rice", "bread", "soup", "noodle", "fruit", "apple", "orange", "grape", "watermelon", "kimchi", "ramen"] },
  { tags: ["drink"], terms: ["drink", "water", "juice", "milk", "coffee", "tea", "alcohol"] },
  { tags: ["person"], terms: ["person", "people", "student", "teacher", "doctor", "engineer", "employee", "police", "chef", "singer"] },
  { tags: ["place"], terms: ["place", "school", "home", "house", "room", "market", "store", "restaurant", "library", "museum", "hospital", "park", "city", "country"] },
  { tags: ["time"], terms: ["time", "today", "tomorrow", "yesterday", "week", "month", "year", "morning", "afternoon", "evening", "recently"] },
  { tags: ["media"], terms: ["music", "movie", "book", "painting", "performance"] },
  { tags: ["study"], terms: ["study", "school", "class", "lesson", "test", "exam", "korean", "english", "language"] },
  { tags: ["clothing"], terms: ["clothes", "shirt", "pants", "coat", "shoes", "boots", "socks", "uniform"] },
  { tags: ["body"], terms: ["eye", "nose", "hand", "foot", "finger", "toe", "wrist", "ankle", "chest", "chin"] },
  { tags: ["grammar"], terms: ["particle", "tense", "conjugation", "verb", "noun", "adjective", "pattern"] },
];

const objectTagRules = [
  { tag: "drink", terms: ["drink"] },
  { tag: "food", terms: ["eat", "cook", "grill", "boil", "steam", "stirfry", "deepfry", "peel", "mix", "cut"] },
  { tag: "book", terms: ["read"] },
  { tag: "media", terms: ["watch", "listen", "hear", "sing"] },
  { tag: "place", terms: ["go", "come", "arrive", "travel", "live"] },
  { tag: "person", terms: ["meet", "call", "tell", "give"] },
  { tag: "thing", terms: ["buy", "make", "bring", "hold", "lose", "organize", "throw"] },
  { tag: "study", terms: ["study", "learn", "remember"] },
];

function normalizeKorean(value) {
  return String(value ?? "")
    .replace(/\u3000/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[~.]/g, "")
    .trim();
}

function normalizeEnglish(value) {
  return String(value ?? "").trim().toLowerCase();
}

function unique(values) {
  return [...new Set(values.filter(Boolean))].sort();
}

function includesAny(text, terms) {
  return terms.some((term) => text.includes(term));
}

function classifyPartOfSpeech(word) {
  const korean = normalizeKorean(word.korean);
  const english = normalizeEnglish(word.english);

  if (english.includes("particle")) return "particle";
  if (english.includes("tense") || english.includes("conjugation") || korean.startsWith("(") || korean.includes("/")) {
    return "pattern";
  }
  if (english.includes("what") || english.includes("where") || english.includes("when") || english.includes("why")) {
    return "pronoun";
  }
  if (english.includes("always") || english.includes("usually") || english.includes("often") || english.includes("sometimes")) {
    return "adverb";
  }
  if (english.includes("to be ") && korean.endsWith("다")) return "adjective";
  if ((english.startsWith("to ") || english.includes(" / to ") || english.includes(", to ")) && korean.endsWith("다")) {
    return "verb";
  }
  if (korean.endsWith("요") || korean.includes(" ")) return "phrase";
  return "noun";
}

function inferTags(word, partOfSpeech) {
  const korean = normalizeKorean(word.korean);
  const english = normalizeEnglish(word.english);
  const tags = [];

  for (const rule of tagRules) {
    if (includesAny(english, rule.terms)) tags.push(...rule.tags);
  }

  if (partOfSpeech === "verb") tags.push("verb");
  if (partOfSpeech === "adjective") tags.push("adjective", "descriptive");
  if (partOfSpeech === "particle" || partOfSpeech === "pattern") tags.push("grammar");
  if (["저", "나", "우리", "저희", "너", "당신", "누구"].some((term) => korean.includes(term))) {
    tags.push("pronoun", "person");
  }
  if (["오늘", "내일", "어제", "지금", "요즘", "매"].some((term) => korean.includes(term))) {
    tags.push("time");
  }

  return unique(tags);
}

function inferSentenceRole(partOfSpeech, tags) {
  if (tags.includes("time")) return "time";
  if (tags.includes("place")) return "place";
  if (partOfSpeech === "verb" || partOfSpeech === "adjective") return "predicate";
  if (partOfSpeech === "adverb" || partOfSpeech === "determiner") return "modifier";
  if (partOfSpeech === "particle" || partOfSpeech === "pattern") return "connector";
  if (partOfSpeech === "pronoun") return "subject";
  if (partOfSpeech === "noun" || partOfSpeech === "phrase") return "object";
  return "none";
}

function inferVerbType(word, partOfSpeech, objectTags) {
  const korean = normalizeKorean(word.korean);

  if (partOfSpeech === "adjective") return "descriptive";
  if (partOfSpeech !== "verb") return "unknown";
  if (["있다", "없다"].includes(korean)) return "existence";
  if (korean === "하다" || korean.endsWith("하다")) return "hada";
  if (objectTags.length > 0) return "transitive";
  return "intransitive";
}

function inferEnglishPlacement(partOfSpeech, tags, modifierKind) {
  if (modifierKind === "time" || tags.includes("time")) return "sentence-front";
  if (modifierKind === "frequency" || modifierKind === "degree") return "before-main-verb";
  if (modifierKind === "quantifier" || partOfSpeech === "determiner") return "before-noun";
  if (partOfSpeech === "verb" || partOfSpeech === "adjective") return "predicate";
  return "none";
}

function inferObjectTags(word, partOfSpeech) {
  if (partOfSpeech !== "verb") return [];

  const english = normalizeEnglish(word.english);
  return unique(
    objectTagRules
      .filter((rule) => includesAny(english, rule.terms))
      .map((rule) => rule.tag)
  );
}

function inferNaturalWith(partOfSpeech, tags, objectTags) {
  const values = [];

  if (partOfSpeech === "noun" || partOfSpeech === "pronoun") {
    values.push("이에요/예요", "이/가 아니에요", "이/가 있어요/없어요", "을/를 좋아해요", "주세요");
  }
  if (partOfSpeech === "verb") {
    values.push("아/어요", "았/었어요", "(으)ㄹ 거예요", "고 싶어요", "고 있어요");
  }
  if (partOfSpeech === "adjective") {
    values.push("네요", "죠", "겠어요", "아/어 보여요", "아/어졌어요");
  }
  if (tags.includes("time")) values.push("time-extra");
  if (tags.includes("frequency")) values.push("frequency-extra");
  if (tags.includes("degree")) values.push("degree-extra");
  if (objectTags.length > 0) values.push(...objectTags.map((tag) => `object:${tag}`));

  return unique(values);
}

function inferUsageProfile(partOfSpeech, tags, semanticTags) {
  const isNounLike = ["noun", "pronoun", "phrase"].includes(partOfSpeech);
  const isConcrete =
    semanticTags.some((tag) =>
      ["thing", "food", "drink", "book", "movie", "music", "clothing"].includes(tag)
    ) || tags.some((tag) => ["thing", "food", "drink", "book", "movie", "music"].includes(tag));
  const isAbstract = tags.includes("abstract") || semanticTags.includes("abstract");

  return {
    canBeSubject: isNounLike || partOfSpeech === "adjective",
    canBeObject: isNounLike && !tags.includes("time") && !tags.includes("place"),
    canTakeObjectParticle: isNounLike && !tags.includes("time") && !tags.includes("place"),
    naturalAsRequestItem: isConcrete && !isAbstract,
    naturalWithExistence: isNounLike,
  };
}

function buildMetadataPatch(word) {
  const partOfSpeech = word.partOfSpeech || classifyPartOfSpeech(word);
  const tags = unique([...(Array.isArray(word.tags) ? word.tags : []), ...inferTags(word, partOfSpeech)]);
  const semanticTags = unique([...(Array.isArray(word.semanticTags) ? word.semanticTags : []), ...tags]);
  const objectTags = unique([...(Array.isArray(word.objectTags) ? word.objectTags : []), ...inferObjectTags(word, partOfSpeech)]);
  const naturalWith = unique([
    ...(Array.isArray(word.naturalWith) ? word.naturalWith : []),
    ...inferNaturalWith(partOfSpeech, tags, objectTags),
  ]);
  const sentenceRole = word.sentenceRole || inferSentenceRole(partOfSpeech, tags);
  const verbType = word.verbType || inferVerbType(word, partOfSpeech, objectTags);
  const modifierKind = word.modifierKind || (["degree", "quantifier", "frequency", "time"].find((tag) => tags.includes(tag)) ?? undefined);
  const englishPlacement =
    word.englishPlacement || inferEnglishPlacement(partOfSpeech, tags, modifierKind);

  return {
    partOfSpeech,
    sentenceRole,
    tags,
    semanticTags,
    objectTags,
    verbType,
    naturalWith,
    allowedWith: unique([...(Array.isArray(word.allowedWith) ? word.allowedWith : []), ...naturalWith]),
    blockedPatterns: Array.isArray(word.blockedPatterns) ? word.blockedPatterns : [],
    naturalPatterns: unique([...(Array.isArray(word.naturalPatterns) ? word.naturalPatterns : []), ...naturalWith]),
    englishPlacement,
    usageProfile: word.usageProfile || inferUsageProfile(partOfSpeech, tags, semanticTags),
    source: word.source || "legacy-import",
    isPatternPiece: partOfSpeech === "particle" || partOfSpeech === "pattern" || tags.some((tag) => ["degree", "quantifier", "frequency", "time"].includes(tag)),
    ...(modifierKind ? { modifierKind } : {}),
  };
}

function buildScreenshotWord(entry, id) {
  const tags = unique(entry.tags ?? []);
  const semanticTags = tags;
  const objectTags = [];
  const naturalWith = inferNaturalWith(entry.partOfSpeech, tags, objectTags);
  const sentenceRole = inferSentenceRole(entry.partOfSpeech, tags);
  const verbType = inferVerbType(entry, entry.partOfSpeech, objectTags);
  const englishPlacement = inferEnglishPlacement(entry.partOfSpeech, tags, entry.modifierKind);

  return {
    id,
    korean: entry.korean,
    english: entry.english,
    honorificLevels: [],
    level: DEFAULT_LEVEL,
    needsReview: true,
    nuance: "",
    extraNotes: "Added from Pattern Lab screenshot vocab migration.",
    lastReviewed: new Date(),
    lastModified: new Date(),
    partOfSpeech: entry.partOfSpeech,
    sentenceRole,
    tags,
    semanticTags,
    objectTags,
    verbType,
    naturalWith,
    allowedWith: naturalWith,
    blockedPatterns: [],
    naturalPatterns: naturalWith,
    englishPlacement,
    usageProfile: inferUsageProfile(entry.partOfSpeech, tags, semanticTags),
    source: "screenshot",
    isPatternPiece: true,
    modifierKind: entry.modifierKind,
  };
}

async function main() {
  const serviceAccount = JSON.parse(fs.readFileSync(SERVICE_ACCOUNT_FILE, "utf8"));
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });

  const db = admin.firestore();
  const collectionRef = db.collection("users").doc(USER_ID).collection("vocabularyWords");
  const snapshot = await collectionRef.get();
  const existingWords = snapshot.docs.map((docSnap) => ({
    docId: docSnap.id,
    ...docSnap.data(),
  }));

  const existingKorean = new Set(existingWords.map((word) => normalizeKorean(word.korean)));
  const maxId = existingWords.reduce((largest, word) => Math.max(largest, Number(word.id) || 0), 0);
  const updates = existingWords.map((word) => ({
    docId: word.docId,
    id: word.id,
    korean: word.korean,
    english: word.english,
    patch: buildMetadataPatch(word),
  }));

  let nextId = maxId + 1;
  const additions = screenshotEntries
    .filter((entry) => !existingKorean.has(normalizeKorean(entry.korean)))
    .map((entry) => buildScreenshotWord(entry, nextId++));

  const report = {
    mode: commit ? "commit" : "dry-run",
    projectId: serviceAccount.project_id,
    userId: USER_ID,
    existingWordCount: existingWords.length,
    updateCount: updates.length,
    screenshotEntryCount: screenshotEntries.length,
    additionCount: additions.length,
    additionPreview: additions,
    updatePreview: updates.slice(0, 40),
  };

  fs.mkdirSync(path.dirname(REPORT_FILE), { recursive: true });
  fs.writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2));

  if (!commit) {
    console.log(`Dry run complete. Wrote ${REPORT_FILE}.`);
    console.log(`Would update ${updates.length} existing words and add ${additions.length} screenshot words.`);
    return;
  }

  let batch = db.batch();
  let operationCount = 0;
  let committed = 0;

  async function queue(ref, data, options) {
    batch.set(ref, data, options);
    operationCount += 1;

    if (operationCount === 400) {
      await batch.commit();
      committed += operationCount;
      batch = db.batch();
      operationCount = 0;
    }
  }

  for (const update of updates) {
    await queue(collectionRef.doc(String(update.id)), update.patch, { merge: true });
  }

  for (const addition of additions) {
    await queue(collectionRef.doc(String(addition.id)), addition);
  }

  if (operationCount > 0) {
    await batch.commit();
    committed += operationCount;
  }

  console.log(`Commit complete. Wrote ${committed} operations.`);
  console.log(`Report written to ${REPORT_FILE}.`);
}

main().catch((error) => {
  console.error("Vocabulary metadata migration failed:", error);
  process.exit(1);
});
