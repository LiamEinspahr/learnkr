import fs from "node:fs";
import path from "node:path";
import admin from "firebase-admin";

const USER_ID = "Ti8YmHPI2CVHiUs8o6pzWVG5Lfs1";
const SERVICE_ACCOUNT_FILE = "serviceAccountKey.json";
const REPORT_FILE = "scripts/pattern-lab-full-seed-preview.json";

const commit = process.argv.includes("--commit");
const validateLocal = process.argv.includes("--validate-local");

const VERB_PATTERNS = [
  6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 30, 31,
  35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 50, 54, 58, 59,
];

const ADJECTIVE_PATTERNS = [
  23, 24, 25, 26, 27, 28, 29, 32, 33, 34, 49, 55, 56, 57,
];

const NO_OBJECT_BLOCKED = [17];
const WEATHER_SAFE_PATTERNS = [6, 7, 8, 10, 23, 24, 25, 26, 27, 28, 29, 32, 33, 34, 37, 40, 41, 49, 54, 57, 58];
const PURE_MOTION_BLOCKED = [17, 22];

const nounId = (id) => `verb-seed-noun-${id}`;
const actionId = (id) => `verb-seed-action-${id}`;
const adjectiveId = (id) => `verb-seed-adj-${id}`;

function inferredNounType(tags) {
  if (tags.includes("person")) return "person";
  if (tags.includes("food")) return "food";
  if (tags.includes("drink")) return "drink";
  if (tags.includes("transportation")) return "transportation";
  if (tags.includes("movie") || tags.includes("music") || tags.includes("book")) return "media";
  if (tags.includes("language")) return "language";
  if (tags.includes("activity") || tags.includes("task") || tags.includes("chore")) return "activity";
  if (tags.includes("time") || tags.includes("duration")) return "time";
  if (tags.includes("money")) return "money";
  if (tags.includes("health")) return "health";
  if (tags.includes("weather")) return "weather";
  if (tags.includes("place") || tags.includes("destination") || tags.includes("workplace")) return "place";
  if (tags.includes("abstract")) return "abstract";
  return "thing";
}

function inferredComparableGroup(tags, nounType) {
  if (tags.includes("chore") || tags.includes("task") || tags.includes("activity")) return "activity";
  if (tags.includes("food") || tags.includes("drink")) return "consumable";
  if (tags.includes("movie") || tags.includes("music") || tags.includes("book") || tags.includes("language")) return "media";
  if (tags.includes("time") || tags.includes("duration")) return "time";
  return nounType;
}

function inferredCanPossess(tags) {
  return !tags.some((tag) =>
    ["activity", "chore", "task", "place", "destination", "path", "weather"].includes(tag)
  );
}

function inferredActionFrame(extra) {
  if (extra.actionFrame) return extra.actionFrame;
  if (extra.fixedSubjectKorean) return "fixed-subject";
  if (extra.tags?.includes("weather")) return "weather";
  if (extra.noObject) return "intransitive";
  return "transitive";
}

function omitUndefined(value) {
  if (Array.isArray(value)) {
    return value.map(omitUndefined);
  }

  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, entry]) => entry !== undefined)
        .map(([key, entry]) => [key, omitUndefined(entry)])
    );
  }

  return value;
}

function row(id, data) {
  return omitUndefined({
    id,
    enabled: true,
    source: "seed",
    createdAt: new Date(),
    lastModified: new Date(),
    ...data,
  });
}

function noun(id, korean, english, tags, extra = {}) {
  const nounType = extra.nounType ?? inferredNounType(tags);

  return row(nounId(id), {
    kind: "noun",
    korean,
    english,
    tags,
    nounType,
    comparableGroup: extra.comparableGroup ?? inferredComparableGroup(tags, nounType),
    canPossess: extra.canPossess ?? inferredCanPossess(tags),
    ...extra,
  });
}

function lastHangulSyllable(text) {
  return [...text].reverse().find((char) => {
    const code = char.charCodeAt(0);
    return code >= 0xac00 && code <= 0xd7a3;
  });
}

function hasBatchim(text) {
  const syllable = lastHangulSyllable(text);
  if (!syllable) return false;

  return (syllable.charCodeAt(0) - 0xac00) % 28 !== 0;
}

function particle(text, withBatchim, withoutBatchim) {
  return `${text}${hasBatchim(text) ? withBatchim : withoutBatchim}`;
}

function nounWithParticles(id, korean, english, tags, extra = {}) {
  return noun(id, korean, english, tags, {
    objectParticleForm: particle(korean, "을", "를"),
    subjectParticleForm: particle(korean, "이", "가"),
    topicParticleForm: particle(korean, "은", "는"),
    ...extra,
  });
}

function identityNoun(id, korean, english, extra = {}) {
  return nounWithParticles(id, korean, english, ["person"], {
    identityNoun: true,
    canPossess: false,
    ...extra,
  });
}

function timeNoun(id, korean, english, extra = {}) {
  return nounWithParticles(id, korean, english, ["time"], {
    nounType: "time",
    comparableGroup: "time",
    canPossess: false,
    blockedPatterns: [3, 5],
    ...extra,
  });
}

function subject(id, korean, english, tags = []) {
  return row(`full-seed-subject-${id}`, {
    kind: "subject",
    korean,
    english,
    tags,
  });
}

function extra(id, korean, english, extraKind, tags = [], extraData = {}) {
  return row(`full-seed-extra-${id}`, {
    kind: "extra",
    korean,
    english,
    tags,
    extraKind,
    ...extraData,
  });
}

function place(id, korean, english) {
  return row(`full-seed-place-${id}`, {
    kind: "place",
    korean,
    english,
    tags: ["place", "destination"],
  });
}

function decoy(id, korean, english, extraKind, tags = []) {
  return row(`full-seed-decoy-${id}`, {
    kind: "decoy",
    korean,
    english,
    tags,
    extraKind,
  });
}

function action(id, korean, english, englishPast, englishGerund, forms, extra = {}) {
  return row(actionId(id), {
    kind: "action",
    korean,
    english,
    englishPast,
    englishGerund,
    tags: ["verb", ...(extra.tags ?? [])],
    actionFrame: inferredActionFrame(extra),
    objectTags: extra.noObject ? [] : (extra.objectTags ?? ["thing"]),
    safePatterns: extra.safePatterns ?? VERB_PATTERNS,
    blockedPatterns: extra.blockedPatterns,
    safeObjectNounIds: extra.safeObjectNounIds,
    blockedObjectNounIds: extra.blockedObjectNounIds,
    noObject: extra.noObject,
    fixedSubjectKorean: extra.fixedSubjectKorean,
    fixedSubjectEnglish: extra.fixedSubjectEnglish,
    forms,
  });
}

function hadaAction(id, korean, english, englishPast, englishGerund, objectTags, extra = {}) {
  const base = korean.replace(/하다$/, "");
  return action(id, korean, english, englishPast, englishGerund, {
    present: `${base}해요`,
    past: `${base}했어요`,
    politeStem: `${base}해`,
    stem: `${base}하`,
    lForm: `${base}할`,
    pastModifier: `${base}한`,
    presentModifier: `${base}하는`,
    ifForm: `${base}하면`,
    command: `${base}하세요`,
  }, { objectTags, ...extra });
}

function noObjectHadaAction(id, korean, english, englishPast, englishGerund, extra = {}) {
  return hadaAction(id, korean, english, englishPast, englishGerund, [], {
    noObject: true,
    blockedPatterns: NO_OBJECT_BLOCKED,
    ...extra,
  });
}

function adjective(id, korean, english, subjectTags, forms, extra = {}) {
  return row(adjectiveId(id), {
    ...extra,
    kind: "adjective",
    korean,
    english,
    tags: ["adjective", ...(extra.tags ?? [])],
    subjectTags,
    safePatterns: extra.safePatterns ?? ADJECTIVE_PATTERNS,
    blockedPatterns: extra.blockedPatterns,
    safeSubjectNounIds: extra.safeSubjectNounIds,
    blockedSubjectNounIds: extra.blockedSubjectNounIds,
    forms,
  });
}

function hadaAdjective(id, korean, english, subjectTags, extra = {}) {
  const base = korean.replace(/하다$/, "");
  return adjective(id, korean, english, subjectTags, {
    present: `${base}해요`,
    past: `${base}했어요`,
    exclaim: `${base}하네요`,
    right: `${base}하죠?`,
    futureGuess: `${base}하겠어요`,
    connective: `${base}해서`,
    since: `${base}하니까`,
    but: `${base}하지만`,
    ifForm: `${base}하면`,
    background: `${base}한데`,
    becauseYouSee: `${base}하거든요`,
    asYouKnow: `${base}하잖아요`,
    evenIf: `${base}해도`,
    looks: `${base}해 보여요`,
    became: `${base}해졌어요`,
    apparently: `${base}한가 봐요`,
  }, extra);
}

const coreRows = [
  subject("jeoneun", "저는", "I", ["person", "polite"]),
  subject("urineun", "우리는", "we", ["people"]),
  extra("today", "오늘", "today", "time", ["time"], { tenseTags: ["present", "past", "future"] }),
  extra("these-days", "요즘", "these days", "time", ["time"], { tenseTags: ["present"] }),
  extra("right-now", "지금", "right now", "time", ["time"], { tenseTags: ["present"] }),
  extra("tomorrow", "내일", "tomorrow", "time", ["time"], { tenseTags: ["future"] }),
  extra("yesterday", "어제", "yesterday", "time", ["time"], { tenseTags: ["past"] }),
  extra("already", "이미", "already", "time", ["time"], { tenseTags: ["past"] }),
  extra("soon", "곧", "soon", "time", ["time"], { tenseTags: ["future"] }),
  extra("morning", "아침", "morning", "time", ["time"], { tenseTags: ["present", "past", "future"] }),
  extra("early", "일찍", "early", "time", ["time"], { tenseTags: ["present", "past", "future"] }),
  extra("late-adverb", "늦게", "late", "time", ["time"], { tenseTags: ["present", "past", "future"] }),
  extra("day-by-day", "하루하루", "day by day", "frequency", ["frequency"]),
  extra("sometimes", "가끔", "sometimes", "frequency", ["frequency"]),
  extra("often", "자주", "often", "frequency", ["frequency"]),
  extra("always", "항상", "always", "frequency", ["frequency"]),
  extra("very", "아주", "very", "degree", ["degree"]),
  extra("very-neutral", "매우", "very / extremely", "degree", ["degree"]),
  extra("very-casual", "너무", "very/too", "degree", ["degree"]),
  extra("a-little", "조금", "a little", "degree", ["degree"]),
  extra("really-actual", "진짜로", "genuinely / actually", "degree", ["degree"]),
  extra("extremely-exceptional", "무척", "extremely", "degree", ["degree"]),
  extra("really-casual", "진짜", "seriously / really", "degree", ["degree"]),
  extra("really-formal", "정말", "truly / really", "degree", ["degree"]),
  extra("very-casual-filler", "되게", "really / very", "degree", ["degree"]),
  extra("quite", "꽤", "quite", "degree", ["degree"]),
  extra("fairly", "상당히", "fairly / quite", "degree", ["degree"]),
  extra("somewhat", "약간", "somewhat / a little", "degree", ["degree"]),
  extra("all", "모든", "all/every", "quantifier", ["thing", "person"]),
  extra("some", "몇몇", "some", "quantifier", ["thing", "person"]),
  extra("many", "많은", "many", "quantifier", ["thing", "person"]),
  extra("at-most", "기껏해야", "at most", "quantifier", ["thing", "person", "time"]),
  extra("at-least", "적어도", "at least", "quantifier", ["thing", "person", "time"]),
  extra("both", "둘 다", "both", "quantifier", ["thing", "person"]),
  extra("either-one", "어느 것이나", "either one", "quantifier", ["thing"]),
  extra("each", "각각", "each", "quantifier", ["thing", "person"]),
  extra("less", "덜", "less", "degree", ["degree"]),
  extra("more", "더", "more", "degree", ["degree"]),
  extra("several", "여러", "several", "quantifier", ["thing", "person", "place"]),
  extra("enough", "충분한", "enough", "quantifier", ["thing", "time"]),
  extra("a-lot-of", "많이", "a lot of", "quantifier", ["thing"]),
  extra("almost-nearly", "거의", "almost / nearly", "degree", ["degree"]),
  extra("most", "대부분", "most", "quantifier", ["thing", "person"]),
  extra("whole-entire", "전체", "the whole / entire", "quantifier", ["thing"]),
  extra("anyone", "누구나", "anyone", "pronoun", ["person"]),
  extra("anything", "무엇이나", "anything", "pronoun", ["thing"]),
  extra("those-girls", "그녀들", "those girls", "pronoun", ["person", "people"]),
  extra("those-guys", "그들", "those guys", "pronoun", ["person", "people"]),
  extra("she-polite", "그분", "she/he, polite", "pronoun", ["person", "polite"]),
  extra("she-casual", "걔", "she/he, casual", "pronoun", ["person", "casual"]),
  extra("you-all", "너희", "you all", "pronoun", ["person", "people", "casual"]),
  extra("you-polite", "당신", "you, polite", "pronoun", ["person", "polite"]),
  extra("you-casual", "너", "you, casual", "pronoun", ["person", "casual"]),
  extra("i-polite", "저", "I, polite", "pronoun", ["person", "polite"]),
  extra("i-casual", "나", "I, casual", "pronoun", ["person", "casual"]),
  extra("no-time", "아무 때도", "no time", "pronoun", ["time", "negative"]),
  extra("nothing", "아무것도", "nothing", "pronoun", ["thing", "negative"]),
  extra("nowhere", "아무 데도", "nowhere", "pronoun", ["place", "negative"]),
  extra("no-person", "아무도", "no one", "pronoun", ["person", "negative"]),
  extra("everywhere-pronoun", "어디나", "everywhere", "pronoun", ["place"]),
  extra("anytime-free", "언제든지", "anytime / whenever", "pronoun", ["time"]),
  extra("anything-free", "뭐든지", "anything / whatever", "pronoun", ["thing"]),
  extra("anywhere-free", "어디든지", "anywhere / wherever", "pronoun", ["place"]),
  extra("anyone-free", "누구든지", "anyone / whoever", "pronoun", ["person"]),
  extra("something-time", "언젠가", "sometime", "pronoun", ["time"]),
  extra("something-thing", "무언가", "something", "pronoun", ["thing"]),
  extra("somewhere", "어딘가", "somewhere", "pronoun", ["place"]),
  extra("someone", "누군가", "someone", "pronoun", ["person"]),
  extra("certain-time", "어떤 때", "a certain time", "pronoun", ["time"]),
  extra("certain-place", "어떤 곳", "a certain place", "pronoun", ["place"]),
  extra("certain-thing", "어떤 것", "a certain thing", "pronoun", ["thing"]),
  extra("certain-person", "어떤 사람", "a certain person", "pronoun", ["person"]),
  extra("every-time", "항상 / 매번", "every time", "frequency", ["frequency"]),
  extra("all-things", "모든 것", "everything / all things", "pronoun", ["thing"]),
  extra("all-places", "모든 곳", "every place / all places", "pronoun", ["place"]),
  extra("all-people", "모든 사람", "every person / all people", "pronoun", ["person"]),
  extra("this-statement", "이 말", "this statement", "pronoun", ["demonstrative", "thing"]),
  extra("that-statement", "그 말", "that statement", "pronoun", ["demonstrative", "thing"]),
  extra("this-time", "이때", "this time", "pronoun", ["demonstrative", "time"]),
  extra("that-time", "그때", "that time", "pronoun", ["demonstrative", "time"]),
  extra("this-side", "이쪽", "this side", "direction", ["direction"]),
  extra("that-side", "그쪽", "that side", "direction", ["direction"]),
  extra("here", "여기", "here", "direction", ["direction", "place"]),
  extra("there", "거기", "there", "direction", ["direction", "place"]),
  extra("this-thing", "이거", "this thing", "pronoun", ["demonstrative", "thing"]),
  extra("that-thing", "그거", "that thing", "pronoun", ["demonstrative", "thing"]),
  extra("this-person", "이 사람", "this person", "pronoun", ["demonstrative", "person"]),
  extra("that-person", "그 사람", "that person", "pronoun", ["demonstrative", "person"]),
  extra("left-direction", "왼쪽으로", "to the left", "direction", ["direction"]),
  extra("right-direction", "오른쪽으로", "to the right", "direction", ["direction"]),
  extra("straight-direction", "직진", "straight", "direction", ["direction"]),
  extra("this-way", "이쪽으로", "this way", "direction", ["direction"]),
  extra("that-way", "그쪽으로", "that way", "direction", ["direction"]),
  extra("nearby-direction", "가까이", "nearby", "direction", ["direction"]),
  extra("away-direction", "멀리", "far away", "direction", ["direction"]),
  place("cafe", "카페에", "to a cafe"),
  place("school", "학교에", "to school"),
  place("home", "집에", "home"),
  decoy("still-yet", "아직", "still / yet", "time", ["time"]),
  decoy("not-at-all", "전혀", "not at all", "frequency", ["frequency"]),
  decoy("please-give", "주세요", "please give me"),
  decoy("is-not", "아니에요", "is not"),
  decoy("not-have", "없어요", "does not exist / do not have"),
];

const supportNouns = [
  timeNoun("evening", "저녁", "evening"),
  timeNoun("noon", "정오/낮", "noon"),
  timeNoun("midnight", "자정", "midnight"),
  timeNoun("dawn", "새벽", "dawn"),
  timeNoun("spring", "봄", "spring", { tags: ["time", "season"] }),
  timeNoun("summer", "여름", "summer", { tags: ["time", "season"] }),
  timeNoun("autumn", "가을", "autumn", { tags: ["time", "season"] }),
  timeNoun("winter", "겨울", "winter", { tags: ["time", "season"] }),
  timeNoun("monday", "월요일", "Monday", { tags: ["time", "day"] }),
  timeNoun("tuesday", "화요일", "Tuesday", { tags: ["time", "day"] }),
  timeNoun("wednesday", "수요일", "Wednesday", { tags: ["time", "day"] }),
  timeNoun("thursday", "목요일", "Thursday", { tags: ["time", "day"] }),
  timeNoun("friday", "금요일", "Friday", { tags: ["time", "day"] }),
  timeNoun("saturday", "토요일", "Saturday", { tags: ["time", "day"] }),
  timeNoun("sunday", "일요일", "Sunday", { tags: ["time", "day"] }),
  identityNoun("tour-guide", "관광 안내원", "a tour guide"),
  identityNoun("civil-servant", "공무원", "a civil servant"),
  identityNoun("office-worker", "회사원", "an office worker"),
  identityNoun("police-officer", "경찰", "a police officer"),
  identityNoun("doctor", "의사", "a doctor"),
  identityNoun("nurse", "간호사", "a nurse"),
  identityNoun("chef", "요리사", "a chef"),
  identityNoun("business-owner", "사업가", "a business owner"),
  identityNoun("hairdresser", "미용사", "a hairdresser"),
  identityNoun("movie-star", "영화배우", "a movie star"),
  identityNoun("engineer", "엔지니어", "an engineer"),
  identityNoun("pupil", "강습생", "a pupil"),
  identityNoun("deacon", "집사님", "a deacon"),
  identityNoun("elder", "장로님", "an elder"),
  identityNoun("pastor", "목사님", "a pastor"),
  nounWithParticles("camera", "카메라", "a camera", ["thing", "buyable", "travel"]),
  nounWithParticles("luggage", "짐", "luggage", ["thing", "travel"]),
  nounWithParticles("reservation", "예약", "a reservation", ["thing", "event"]),
  nounWithParticles("map", "지도", "a map", ["thing", "travel", "buyable"], { naturalAsRequestItem: true }),
  nounWithParticles("backpack", "배낭", "a backpack", ["thing", "travel", "buyable"]),
  nounWithParticles("suitcase", "여행 가방", "a suitcase", ["thing", "travel", "buyable"]),
  nounWithParticles("ticket", "표", "a ticket", ["thing", "travel", "buyable"], { naturalAsRequestItem: true }),
  nounWithParticles("passport", "여권", "a passport", ["thing", "travel"]),
  nounWithParticles("table", "탁자", "a table", ["thing", "furniture", "buyable"]),
  nounWithParticles("sofa", "소파", "a sofa", ["thing", "furniture", "buyable"]),
  nounWithParticles("bed", "침대", "a bed", ["thing", "furniture", "buyable"]),
  nounWithParticles("closet", "옷장", "a closet", ["thing", "furniture", "buyable"]),
  nounWithParticles("stairs", "계단", "stairs", ["place", "path"]),
  nounWithParticles("wall", "벽", "a wall", ["thing", "structure"]),
  nounWithParticles("ceiling", "천장", "a ceiling", ["thing", "structure"]),
  nounWithParticles("floor", "바닥", "the floor", ["thing", "structure"]),
  nounWithParticles("window", "창문", "a window", ["thing", "structure", "buyable"]),
  nounWithParticles("door", "문", "a door", ["thing", "structure", "buyable"]),
  nounWithParticles("dining-room", "식당", "a dining room", ["place", "room", "destination"]),
  nounWithParticles("kitchen", "부엌", "a kitchen", ["place", "room"]),
  nounWithParticles("bathroom", "화장실", "a bathroom", ["place", "room"]),
  nounWithParticles("bedroom", "침실", "a bedroom", ["place", "room"]),
  nounWithParticles("living-room", "거실", "a living room", ["place", "room"]),
  nounWithParticles("wind", "바람", "wind", ["weather", "thing"]),
  nounWithParticles("sun", "태양", "the sun", ["nature", "thing"]),
  nounWithParticles("cloud", "구름", "a cloud", ["weather", "nature", "thing"]),
  nounWithParticles("mailbox", "우편함", "a mailbox", ["thing", "outdoor"]),
  nounWithParticles("streetlight", "가로등", "a streetlight", ["thing", "outdoor"]),
  nounWithParticles("bench", "벤치", "a bench", ["thing", "furniture", "outdoor"]),
  nounWithParticles("sidewalk", "인도", "a sidewalk", ["path", "place"]),
  nounWithParticles("road-paved", "도로", "a road", ["path", "place"]),
  nounWithParticles("grass", "잔디", "grass", ["nature", "thing"]),
  nounWithParticles("flower", "꽃", "a flower", ["plant", "nature", "thing", "buyable"], { naturalAsRequestItem: true }),
  nounWithParticles("tree", "나무", "a tree", ["plant", "nature", "thing"]),
  nounWithParticles("baptism", "세례", "baptism", ["church", "event", "abstract"]),
  nounWithParticles("choir", "성가대", "a choir", ["church", "person", "people"]),
  nounWithParticles("communion", "성찬식", "communion", ["church", "event"]),
  nounWithParticles("offering", "헌금", "an offering", ["church", "money", "thing"]),
  nounWithParticles("pulpit", "강단", "a pulpit", ["church", "thing", "furniture"]),
  nounWithParticles("cross", "십자가", "a cross", ["church", "thing", "buyable"]),
  nounWithParticles("hymnal", "찬송가", "a hymnal", ["church", "book", "thing", "buyable"]),
  nounWithParticles("prayer", "기도", "prayer", ["church", "activity", "abstract"]),
  nounWithParticles("bible", "성경", "a Bible", ["church", "book", "thing", "buyable"], { naturalAsRequestItem: true }),
  nounWithParticles("church", "교회", "a church", ["church", "place", "destination"]),
  nounWithParticles("whiteboard", "화이트보드", "a whiteboard", ["thing", "school", "office", "buyable"]),
  nounWithParticles("file-folder", "파일철", "a file folder", ["thing", "office", "buyable"]),
  nounWithParticles("stapler", "스테이플러", "a stapler", ["thing", "office", "buyable"]),
  nounWithParticles("notebook", "공책", "a notebook", ["thing", "school", "buyable"], { naturalAsRequestItem: true }),
  nounWithParticles("pencil", "연필", "a pencil", ["thing", "school", "buyable"], { naturalAsRequestItem: true }),
  nounWithParticles("pen", "펜", "a pen", ["thing", "school", "office", "buyable"], { naturalAsRequestItem: true }),
  nounWithParticles("paper", "종이", "paper", ["thing", "school", "office", "buyable"], { naturalAsRequestItem: true }),
  nounWithParticles("printer", "프린터", "a printer", ["thing", "office", "buyable"]),
  nounWithParticles("monitor", "모니터", "a monitor", ["thing", "office", "electronics", "buyable"]),
  nounWithParticles("mouse", "마우스", "a mouse", ["thing", "office", "electronics", "buyable"]),
  nounWithParticles("keyboard", "키보드", "a keyboard", ["thing", "office", "electronics", "buyable"]),
  nounWithParticles("laptop", "노트북", "a laptop", ["thing", "office", "electronics", "buyable"]),
  nounWithParticles("computer", "컴퓨터", "a computer", ["thing", "office", "electronics", "buyable"]),
  nounWithParticles("chair", "의자", "a chair", ["thing", "furniture", "buyable"]),
  nounWithParticles("desk", "책상", "a desk", ["thing", "furniture", "office", "buyable"]),
  nounWithParticles("rice-cooker", "밥솥", "a rice cooker", ["thing", "kitchen", "electronics", "buyable"]),
  nounWithParticles("dish-soap", "주방세제", "dish soap", ["thing", "kitchen", "buyable"]),
  nounWithParticles("sink", "싱크대", "a sink", ["thing", "kitchen", "structure"]),
  nounWithParticles("microwave", "전자레인지", "a microwave", ["thing", "kitchen", "electronics", "buyable"]),
  nounWithParticles("refrigerator", "냉장고", "a refrigerator", ["thing", "kitchen", "electronics", "buyable"]),
  nounWithParticles("cutting-board", "도마", "a cutting board", ["thing", "kitchen", "buyable"]),
  nounWithParticles("pan", "프라이팬", "a pan", ["thing", "kitchen", "buyable"]),
  nounWithParticles("pot", "냄비", "a pot", ["thing", "kitchen", "buyable"]),
  nounWithParticles("mug", "머그컵", "a mug", ["thing", "kitchen", "drink", "buyable"]),
  nounWithParticles("cup", "컵", "a cup", ["thing", "kitchen", "drink", "buyable"]),
  nounWithParticles("bowl", "그릇", "a bowl", ["thing", "kitchen", "buyable"]),
  nounWithParticles("plate", "접시", "a plate", ["thing", "kitchen", "buyable"]),
  nounWithParticles("knife", "칼", "a knife", ["thing", "kitchen", "buyable"]),
  nounWithParticles("fork", "포크", "a fork", ["thing", "kitchen", "buyable"]),
  nounWithParticles("spoon", "숟가락", "a spoon", ["thing", "kitchen", "buyable"]),
  nounWithParticles("raincoat", "비옷", "a raincoat", ["clothing", "buyable"]),
  nounWithParticles("apron", "앞치마", "an apron", ["clothing", "buyable"]),
  nounWithParticles("uniform", "교복 / 유니폼", "a uniform", ["clothing", "buyable"]),
  nounWithParticles("pajamas", "잠옷", "pajamas", ["clothing", "buyable"]),
  nounWithParticles("bra", "브라 / 브래지어", "a bra", ["clothing", "buyable"]),
  nounWithParticles("lingerie", "란제리", "lingerie", ["clothing", "buyable"]),
  nounWithParticles("thermal-underwear", "내복", "thermal underwear", ["clothing", "buyable"]),
  nounWithParticles("undershirt", "내의 / 러닝셔츠", "an undershirt", ["clothing", "buyable"]),
  nounWithParticles("briefs-panties", "팬티", "briefs / panties", ["clothing", "buyable"]),
  nounWithParticles("underwear", "속옷", "underwear", ["clothing", "buyable"]),
  nounWithParticles("scarf", "목도리", "a scarf", ["clothing", "accessory", "buyable"]),
  nounWithParticles("watch", "시계", "a watch", ["accessory", "buyable"]),
  nounWithParticles("earrings", "귀걸이", "earrings", ["accessory", "buyable"]),
  nounWithParticles("necklace", "목걸이", "a necklace", ["accessory", "buyable"]),
  nounWithParticles("ring", "반지", "a ring", ["accessory", "buyable"]),
  nounWithParticles("hat", "모자", "a hat", ["headwear", "accessory", "buyable"]),
  nounWithParticles("glasses", "안경", "glasses", ["eyewear", "accessory", "buyable"]),
  nounWithParticles("socks", "양말", "socks", ["footwear", "clothing", "buyable"]),
  nounWithParticles("suit", "정장", "a suit", ["clothing", "buyable"]),
  nounWithParticles("dress", "원피스", "a dress", ["clothing", "buyable"]),
  nounWithParticles("skirt", "치마", "a skirt", ["clothing", "buyable"]),
  nounWithParticles("jeans", "청바지", "jeans", ["clothing", "buyable"]),
  nounWithParticles("jacket", "재킷 / 자켓", "a jacket", ["clothing", "buyable"]),
  nounWithParticles("t-shirt", "티셔츠", "a T-shirt", ["clothing", "buyable"]),
  nounWithParticles("rain-boots", "장화", "rain boots", ["footwear", "buyable"]),
  nounWithParticles("boots", "부츠", "boots", ["footwear", "buyable"]),
  nounWithParticles("dress-shoes", "구두", "dress shoes", ["footwear", "buyable"]),
  nounWithParticles("shoes", "신발", "shoes", ["footwear", "buyable"]),
  nounWithParticles("tennis-shoes", "운동화", "tennis shoes", ["footwear", "buyable"]),
  nounWithParticles("shorts", "반바지", "shorts", ["clothing", "buyable"]),
  nounWithParticles("pants", "바지", "pants", ["clothing", "buyable"]),
  nounWithParticles("shirt", "셔츠", "a shirt", ["clothing", "buyable"]),
  nounWithParticles("dress-shirt", "와이셔츠", "a dress shirt", ["clothing", "buyable"]),
  nounWithParticles("cheek", "볼", "a cheek", ["body", "thing"]),
  nounWithParticles("forehead", "이마", "a forehead", ["body", "thing"]),
  nounWithParticles("thigh", "허벅지", "a thigh", ["body", "thing"]),
  nounWithParticles("calf", "종아리", "a calf", ["body", "thing"]),
  nounWithParticles("ankle", "발목", "an ankle", ["body", "thing"]),
  nounWithParticles("heel", "발꿈치", "a heel", ["body", "thing"]),
  nounWithParticles("sole", "발바닥", "a sole", ["body", "thing"]),
  nounWithParticles("toe", "발가락", "a toe", ["body", "thing"]),
  nounWithParticles("toenail", "발톱", "a toenail", ["body", "thing"]),
  nounWithParticles("finger", "손가락", "a finger", ["body", "thing"]),
  nounWithParticles("fingernail", "손톱", "a fingernail", ["body", "thing"]),
  nounWithParticles("wrist", "손목", "a wrist", ["body", "thing"]),
  nounWithParticles("elbow", "팔꿈치", "an elbow", ["body", "thing"]),
  nounWithParticles("palm", "손바닥", "a palm", ["body", "thing"]),
  nounWithParticles("armpit", "겨드랑이", "an armpit", ["body", "thing"]),
  nounWithParticles("chest", "가슴", "a chest", ["body", "thing"]),
  nounWithParticles("belly-button", "배꼽", "a belly button", ["body", "thing"]),
  nounWithParticles("chin", "턱", "a chin", ["body", "thing"]),
  nounWithParticles("eyebrows", "눈썹", "eyebrows", ["body", "thing"]),
  nounWithParticles("eyes", "눈", "eyes", ["body", "thing"]),
  nounWithParticles("mind", "마음", "the mind", ["body", "abstract"]),
  nounWithParticles("heart", "마음 / 심장", "heart", ["body", "abstract"]),
  nounWithParticles("head-hair", "머리 / 머리칼", "head / hair", ["body", "thing"]),
  nounWithParticles("teeth", "이 / 이빨", "tooth / teeth", ["body", "thing"]),
  nounWithParticles("shoulder", "어깨", "a shoulder", ["body", "thing"]),
  nounWithParticles("stomach", "배", "stomach / belly", ["body", "thing"]),
  nounWithParticles("face", "얼굴", "a face", ["body", "thing"]),
  nounWithParticles("foot", "발", "a foot", ["body", "thing"]),
  nounWithParticles("knee", "무릎", "a knee", ["body", "thing"]),
  nounWithParticles("ear", "귀", "an ear", ["body", "thing"]),
  nounWithParticles("leg", "다리", "a leg", ["body", "thing"]),
  nounWithParticles("mouth-lips", "입", "mouth / lips", ["body", "thing"]),
  nounWithParticles("arm", "팔", "an arm", ["body", "thing"]),
  nounWithParticles("neck", "목", "a neck", ["body", "thing"]),
  nounWithParticles("hand", "손", "a hand", ["body", "thing"]),
  noun("work", "일", "work", ["activity", "task"], { objectParticleForm: "일을" }),
  noun("exercise", "운동", "exercise", ["activity", "health"], { objectParticleForm: "운동을" }),
  noun("practice", "연습", "practice", ["activity", "study"], { objectParticleForm: "연습을" }),
  noun("cooking", "요리", "cooking", ["activity", "food"], { objectParticleForm: "요리를" }),
  noun("laundry", "빨래", "laundry", ["chore"], { objectParticleForm: "빨래를" }),
  noun("dishes", "설거지", "the dishes", ["chore"], { objectParticleForm: "설거지를" }),
  noun("phone-call", "전화", "the phone", ["phone"], { objectParticleForm: "전화를" }),
  noun("contact", "연락", "contact", ["phone", "message"], { objectParticleForm: "연락을" }),
  noun("question", "질문", "a question", ["question"], { objectParticleForm: "질문을" }),
  noun("letter", "편지", "a letter", ["message", "thing"], { objectParticleForm: "편지를" }),
  noun("trash", "쓰레기", "trash", ["trash", "thing"], { objectParticleForm: "쓰레기를" }),
  noun("clothes", "옷", "clothes", ["clothing", "thing"], { objectParticleForm: "옷을" }),
  noun("plant", "화분", "a plant", ["plant", "thing"], { objectParticleForm: "화분에" }),
  noun("water", "물", "water", ["drink", "thing"], { objectParticleForm: "물을", naturalAsRequestItem: true }),
  noun("meeting", "모임", "a meeting", ["event"], { objectParticleForm: "모임을" }),
  noun("place", "장소", "a place", ["place"], { objectParticleForm: "장소를" }),
  noun("time", "시간", "time", ["time", "abstract", "duration"], {
    objectParticleForm: "시간을",
    subjectParticleForm: "시간이",
    topicParticleForm: "시간은",
    safePatterns: [3, 53],
  }),
  noun("money", "돈", "money", ["money", "abstract"], { objectParticleForm: "돈을" }),
  noun("fee", "회비", "dues", ["money"], { objectParticleForm: "회비를" }),
  noun("gift", "선물", "a gift", ["thing", "buyable"], { objectParticleForm: "선물을", naturalAsRequestItem: true }),
  noun("item", "물건", "an item", ["thing"], { objectParticleForm: "물건을", naturalAsRequestItem: true }),
  noun("bus", "버스", "the bus", ["transportation"], { objectParticleForm: "버스를" }),
  noun("bus-from", "버스에서", "the bus", ["transportation"], {
    objectParticleForm: "버스에서",
    blockedPatterns: [1, 2, 3, 4, 5, 51, 52, 53],
  }),
  noun("subway", "지하철", "the subway", ["transportation"], { objectParticleForm: "지하철을" }),
  noun("road", "길", "the road", ["path", "place"], { objectParticleForm: "길을" }),
  noun("school-destination", "학교", "school", ["destination", "place"], { objectParticleForm: "학교에" }),
  noun("home-destination", "집", "home", ["destination", "place"], { objectParticleForm: "집에" }),
  noun("office-place", "회사", "the office", ["workplace", "place", "destination"], { objectParticleForm: "회사에서" }),
  noun("korea-place", "한국", "Korea", ["place", "destination"], { objectParticleForm: "한국을" }),
  noun("cafe-place", "카페", "a cafe", ["place", "destination"], { objectParticleForm: "카페에" }),
  noun("friend", "친구", "a friend", ["person"], { objectParticleForm: "친구를", subjectParticleForm: "친구가", identityNoun: true }),
  noun("teacher", "선생님", "a teacher", ["person"], { objectParticleForm: "선생님을", subjectParticleForm: "선생님이", identityNoun: true }),
  noun("food", "음식", "food", ["food", "thing"], { objectParticleForm: "음식을", naturalAsRequestItem: true }),
  noun("kimchi", "김치", "kimchi", ["food", "thing"], { objectParticleForm: "김치를", naturalAsRequestItem: true }),
  noun("movie", "영화", "a movie", ["movie", "thing"], { objectParticleForm: "영화를" }),
  noun("music", "음악", "music", ["music", "thing"], { objectParticleForm: "음악을" }),
  noun("korean-language", "한국어", "Korean", ["language", "study"], { objectParticleForm: "한국어를" }),
];

const actionRows = [
  action("do", "하다", "do", "did", "doing", {
    present: "해요", past: "했어요", politeStem: "해", stem: "하", lForm: "할",
    pastModifier: "한", presentModifier: "하는", ifForm: "하면", command: "하세요",
  }, { objectTags: ["activity", "task", "chore"] }),
  action("go", "가다", "go", "went", "going", {
    present: "가요", past: "갔어요", politeStem: "가", stem: "가", lForm: "갈",
    pastModifier: "간", presentModifier: "가는", ifForm: "가면", command: "가세요",
  }, { noObject: true, actionFrame: "motion", blockedPatterns: PURE_MOTION_BLOCKED }),
  action("watch", "보다", "watch", "watched", "watching", {
    present: "봐요", past: "봤어요", politeStem: "봐", stem: "보", lForm: "볼",
    pastModifier: "본", presentModifier: "보는", ifForm: "보면", command: "보세요",
  }, { objectTags: ["movie", "thing"] }),
  action("sleep", "자다", "sleep", "slept", "sleeping", {
    present: "자요", past: "잤어요", politeStem: "자", stem: "자", lForm: "잘",
    pastModifier: "잔", presentModifier: "자는", ifForm: "자면", command: "자세요",
  }, { noObject: true, blockedPatterns: [17] }),
  action("eat", "먹다", "eat", "ate", "eating", {
    present: "먹어요", past: "먹었어요", politeStem: "먹어", stem: "먹", lForm: "먹을",
    pastModifier: "먹은", presentModifier: "먹는", ifForm: "먹으면", command: "먹으세요",
  }, { objectTags: ["food"] }),
  action("drink", "마시다", "drink", "drank", "drinking", {
    present: "마셔요", past: "마셨어요", politeStem: "마셔", stem: "마시", lForm: "마실",
    pastModifier: "마신", presentModifier: "마시는", ifForm: "마시면", command: "마시세요",
  }, { objectTags: ["drink"] }),
  hadaAction("speak", "말하다", "speak", "spoke", "speaking", ["language"]),
  noObjectHadaAction("work", "일하다", "work", "worked", "working"),
  action("make", "만들다", "make", "made", "making", {
    present: "만들어요", past: "만들었어요", politeStem: "만들어", stem: "만들", lForm: "만들",
    pastModifier: "만든", presentModifier: "만드는", ifForm: "만들면", command: "만드세요",
  }, { objectTags: ["food", "thing"] }),
  hadaAction("cook", "요리하다", "cook", "cooked", "cooking", ["food"]),
  action("meet", "만나다", "meet", "met", "meeting", {
    present: "만나요", past: "만났어요", politeStem: "만나", stem: "만나", lForm: "만날",
    pastModifier: "만난", presentModifier: "만나는", ifForm: "만나면", command: "만나세요",
  }, { objectTags: ["person"] }),
  action("come", "오다", "come", "came", "coming", {
    present: "와요", past: "왔어요", politeStem: "와", stem: "오", lForm: "올",
    pastModifier: "온", presentModifier: "오는", ifForm: "오면", command: "오세요",
  }, { noObject: true, actionFrame: "motion", blockedPatterns: PURE_MOTION_BLOCKED }),
  action("buy", "사다", "buy", "bought", "buying", {
    present: "사요", past: "샀어요", politeStem: "사", stem: "사", lForm: "살",
    pastModifier: "산", presentModifier: "사는", ifForm: "사면", command: "사세요",
  }, { objectTags: ["buyable", "food", "drink", "thing"] }),
  action("live", "살다", "live", "lived", "living", {
    present: "살아요", past: "살았어요", politeStem: "살아", stem: "살", lForm: "살",
    pastModifier: "산", presentModifier: "사는", ifForm: "살면", command: "사세요",
  }, { noObject: true, blockedPatterns: [15, 16, 17, 22] }),
  action("rest", "쉬다", "rest", "rested", "resting", {
    present: "쉬어요", past: "쉬었어요", politeStem: "쉬어", stem: "쉬", lForm: "쉴",
    pastModifier: "쉰", presentModifier: "쉬는", ifForm: "쉬면", command: "쉬세요",
  }, { noObject: true, blockedPatterns: [17] }),
  hadaAction("start", "시작하다", "start", "started", "starting", ["activity", "task", "study"]),
  action("attend", "다니다", "go to", "went to", "going to", {
    present: "다녀요", past: "다녔어요", politeStem: "다녀", stem: "다니", lForm: "다닐",
    pastModifier: "다닌", presentModifier: "다니는", ifForm: "다니면", command: "다니세요",
  }, { objectTags: ["destination", "workplace"], actionFrame: "motion", blockedPatterns: [17, 22] }),
  action("give-honorific", "드리다", "give", "gave", "giving", {
    present: "드려요", past: "드렸어요", politeStem: "드려", stem: "드리", lForm: "드릴",
    pastModifier: "드린", presentModifier: "드리는", ifForm: "드리면", command: "드리세요",
  }, { objectTags: ["thing", "buyable"] }),
  action("listen", "듣다", "listen to", "listened to", "listening to", {
    present: "들어요", past: "들었어요", politeStem: "들어", stem: "듣", lForm: "들을",
    pastModifier: "들은", presentModifier: "듣는", ifForm: "들으면", command: "들으세요",
  }, { objectTags: ["music", "language"] }),
  action("walk", "걷다", "walk", "walked", "walking", {
    present: "걸어요", past: "걸었어요", politeStem: "걸어", stem: "걷", lForm: "걸을",
    pastModifier: "걸은", presentModifier: "걷는", ifForm: "걸으면", command: "걸으세요",
  }, { noObject: true, actionFrame: "motion", blockedPatterns: [17] }),
  noObjectHadaAction("exercise", "운동하다", "exercise", "exercised", "exercising"),
  hadaAction("travel", "여행하다", "travel", "traveled", "traveling", ["place", "destination"]),
  noObjectHadaAction("talk", "이야기하다", "talk", "talked", "talking"),
  hadaAction("sightsee", "구경하다", "look around", "looked around", "looking around", ["place", "thing"]),
  action("bring", "가져오다", "bring", "brought", "bringing", {
    present: "가져와요", past: "가져왔어요", politeStem: "가져와", stem: "가져오", lForm: "가져올",
    pastModifier: "가져온", presentModifier: "가져오는", ifForm: "가져오면", command: "가져오세요",
  }, { objectTags: ["thing", "buyable", "food", "drink"] }),
  action("take", "가져가다", "take", "took", "taking", {
    present: "가져가요", past: "가져갔어요", politeStem: "가져가", stem: "가져가", lForm: "가져갈",
    pastModifier: "가져간", presentModifier: "가져가는", ifForm: "가져가면", command: "가져가세요",
  }, { objectTags: ["thing", "buyable", "food", "drink"] }),
  action("answer-phone", "받다", "answer", "answered", "answering", {
    present: "받아요", past: "받았어요", politeStem: "받아", stem: "받", lForm: "받을",
    pastModifier: "받은", presentModifier: "받는", ifForm: "받으면", command: "받으세요",
  }, { objectTags: ["phone"], blockedPatterns: [17, 22] }),
  action("take-time", "걸리다", "take time", "took time", "taking time", {
    present: "걸려요", past: "걸렸어요", politeStem: "걸려", stem: "걸리", lForm: "걸릴",
    pastModifier: "걸린", presentModifier: "걸리는", ifForm: "걸리면", command: "걸리세요",
  }, { noObject: true, fixedSubjectKorean: "시간이", fixedSubjectEnglish: "it", blockedPatterns: [13, 15, 16, 17, 19, 20, 21, 22, 31, 47, 59] }),
  action("ride", "타다", "ride", "rode", "riding", {
    present: "타요", past: "탔어요", politeStem: "타", stem: "타", lForm: "탈",
    pastModifier: "탄", presentModifier: "타는", ifForm: "타면", command: "타세요",
  }, { objectTags: ["transportation"], actionFrame: "motion" }),
  action("get-off", "내리다", "get off", "got off", "getting off", {
    present: "내려요", past: "내렸어요", politeStem: "내려", stem: "내리", lForm: "내릴",
    pastModifier: "내린", presentModifier: "내리는", ifForm: "내리면", command: "내리세요",
  }, { objectTags: ["transportation"], actionFrame: "motion" }),
  action("transfer", "갈아타다", "transfer to", "transferred to", "transferring to", {
    present: "갈아타요", past: "갈아탔어요", politeStem: "갈아타", stem: "갈아타", lForm: "갈아탈",
    pastModifier: "갈아탄", presentModifier: "갈아타는", ifForm: "갈아타면", command: "갈아타세요",
  }, { objectTags: ["transportation"], actionFrame: "motion", blockedPatterns: [17, 22] }),
  action("write", "쓰다", "write", "wrote", "writing", {
    present: "써요", past: "썼어요", politeStem: "써", stem: "쓰", lForm: "쓸",
    pastModifier: "쓴", presentModifier: "쓰는", ifForm: "쓰면", command: "쓰세요",
  }, { objectTags: ["message", "question"] }),
  action("get-up", "일어나다", "get up", "got up", "getting up", {
    present: "일어나요", past: "일어났어요", politeStem: "일어나", stem: "일어나", lForm: "일어날",
    pastModifier: "일어난", presentModifier: "일어나는", ifForm: "일어나면", command: "일어나세요",
  }, { noObject: true, blockedPatterns: [17, 22] }),
  action("enter", "들어가다", "go in", "went in", "going in", {
    present: "들어가요", past: "들어갔어요", politeStem: "들어가", stem: "들어가", lForm: "들어갈",
    pastModifier: "들어간", presentModifier: "들어가는", ifForm: "들어가면", command: "들어가세요",
  }, { noObject: true, actionFrame: "motion", blockedPatterns: PURE_MOTION_BLOCKED }),
  action("come-in", "들어오다", "come in", "came in", "coming in", {
    present: "들어와요", past: "들어왔어요", politeStem: "들어와", stem: "들어오", lForm: "들어올",
    pastModifier: "들어온", presentModifier: "들어오는", ifForm: "들어오면", command: "들어오세요",
  }, { noObject: true, actionFrame: "motion", blockedPatterns: PURE_MOTION_BLOCKED }),
  action("go-up", "올라가다", "go up", "went up", "going up", {
    present: "올라가요", past: "올라갔어요", politeStem: "올라가", stem: "올라가", lForm: "올라갈",
    pastModifier: "올라간", presentModifier: "올라가는", ifForm: "올라가면", command: "올라가세요",
  }, { noObject: true, actionFrame: "motion", blockedPatterns: PURE_MOTION_BLOCKED }),
  action("go-down", "내려가다", "go down", "went down", "going down", {
    present: "내려가요", past: "내려갔어요", politeStem: "내려가", stem: "내려가", lForm: "내려갈",
    pastModifier: "내려간", presentModifier: "내려가는", ifForm: "내려가면", command: "내려가세요",
  }, { noObject: true, actionFrame: "motion", blockedPatterns: PURE_MOTION_BLOCKED }),
  action("go-out", "나가다", "go out", "went out", "going out", {
    present: "나가요", past: "나갔어요", politeStem: "나가", stem: "나가", lForm: "나갈",
    pastModifier: "나간", presentModifier: "나가는", ifForm: "나가면", command: "나가세요",
  }, { noObject: true, actionFrame: "motion", blockedPatterns: PURE_MOTION_BLOCKED }),
  action("cross", "건너다", "cross", "crossed", "crossing", {
    present: "건너요", past: "건넜어요", politeStem: "건너", stem: "건너", lForm: "건널",
    pastModifier: "건넌", presentModifier: "건너는", ifForm: "건너면", command: "건너세요",
  }, { objectTags: ["path"], actionFrame: "motion" }),
  action("pass", "지나다", "pass", "passed", "passing", {
    present: "지나요", past: "지났어요", politeStem: "지나", stem: "지나", lForm: "지날",
    pastModifier: "지난", presentModifier: "지나는", ifForm: "지나면", command: "지나세요",
  }, { objectTags: ["path", "place"], actionFrame: "motion" }),
  action("ask", "물어보다", "ask", "asked", "asking", {
    present: "물어봐요", past: "물어봤어요", politeStem: "물어봐", stem: "물어보", lForm: "물어볼",
    pastModifier: "물어본", presentModifier: "물어보는", ifForm: "물어보면", command: "물어보세요",
  }, { objectTags: ["question", "person"] }),
  noObjectHadaAction("worry", "걱정하다", "worry", "worried", "worrying", { blockedPatterns: [17, 22] }),
  hadaAction("practice", "연습하다", "practice", "practiced", "practicing", ["language", "activity", "study"]),
  noObjectHadaAction("recover", "회복하다", "recover", "recovered", "recovering", { tags: ["health"], blockedPatterns: [17, 22] }),
  action("catch-cold", "감기에 걸리다", "catch a cold", "caught a cold", "catching a cold", {
    present: "감기에 걸려요", past: "감기에 걸렸어요", politeStem: "감기에 걸려", stem: "감기에 걸리", lForm: "감기에 걸릴",
    pastModifier: "감기에 걸린", presentModifier: "감기에 걸리는", ifForm: "감기에 걸리면", command: "감기에 걸리세요",
  }, { noObject: true, tags: ["health"], blockedPatterns: [13, 15, 16, 17, 19, 20, 22, 31, 47, 59] }),
  action("cough", "기침을 하다", "cough", "coughed", "coughing", {
    present: "기침을 해요", past: "기침을 했어요", politeStem: "기침을 해", stem: "기침을 하", lForm: "기침을 할",
    pastModifier: "기침을 한", presentModifier: "기침을 하는", ifForm: "기침을 하면", command: "기침을 하세요",
  }, { noObject: true, tags: ["health"], blockedPatterns: [17, 22] }),
  action("have-fever", "열이 나다", "have a fever", "had a fever", "having a fever", {
    present: "열이 나요", past: "열이 났어요", politeStem: "열이 나", stem: "열이 나", lForm: "열이 날",
    pastModifier: "열이 난", presentModifier: "열이 나는", ifForm: "열이 나면", command: "열이 나세요",
  }, { noObject: true, tags: ["health"], blockedPatterns: [13, 15, 16, 17, 19, 20, 22, 31, 47, 59] }),
  hadaAction("invite", "초대하다", "invite", "invited", "inviting", ["person"]),
  hadaAction("prepare", "준비하다", "prepare", "prepared", "preparing", ["event", "food", "thing"]),
  hadaAction("reserve", "예약하다", "reserve", "reserved", "reserving", ["place"]),
  hadaAction("decide", "정하다", "decide", "decided", "deciding", ["time", "place", "event"]),
  hadaAction("contact", "연락하다", "contact", "contacted", "contacting", ["person", "phone"]),
  action("gather", "모으다", "collect", "collected", "collecting", {
    present: "모아요", past: "모았어요", politeStem: "모아", stem: "모으", lForm: "모을",
    pastModifier: "모은", presentModifier: "모으는", ifForm: "모으면", command: "모으세요",
  }, { objectTags: ["money", "thing"] }),
  noObjectHadaAction("think", "생각하다", "think", "thought", "thinking", { blockedPatterns: [17, 22] }),
  hadaAction("congratulate", "축하하다", "congratulate", "congratulated", "congratulating", ["person", "event"]),
  hadaAction("do-laundry", "빨래하다", "do laundry", "did laundry", "doing laundry", ["chore"], { noObject: true, blockedPatterns: [17] }),
  hadaAction("organize", "정리하다", "organize", "organized", "organizing", ["thing", "clothing", "trash"]),
  hadaAction("wash-dishes", "설거지하다", "wash the dishes", "washed the dishes", "washing the dishes", ["chore"], { noObject: true, blockedPatterns: [17] }),
  action("water-plant", "주다", "give", "gave", "giving", {
    present: "줘요", past: "줬어요", politeStem: "줘", stem: "주", lForm: "줄",
    pastModifier: "준", presentModifier: "주는", ifForm: "주면", command: "주세요",
  }, { objectTags: ["drink", "plant"], blockedPatterns: [22] }),
  action("water-potted-plant", "화분에 물을 주다", "water the plant", "watered the plant", "watering the plant", {
    present: "화분에 물을 줘요", past: "화분에 물을 줬어요", politeStem: "화분에 물을 줘", stem: "화분에 물을 주", lForm: "화분에 물을 줄",
    pastModifier: "화분에 물을 준", presentModifier: "화분에 물을 주는", ifForm: "화분에 물을 주면", command: "화분에 물을 주세요",
  }, { noObject: true, tags: ["plant"], blockedPatterns: [17, 22] }),
  action("throw-away", "버리다", "throw away", "threw away", "throwing away", {
    present: "버려요", past: "버렸어요", politeStem: "버려", stem: "버리", lForm: "버릴",
    pastModifier: "버린", presentModifier: "버리는", ifForm: "버리면", command: "버리세요",
  }, { objectTags: ["trash", "thing"] }),
  action("change-clothes", "갈아입다", "change into", "changed into", "changing into", {
    present: "갈아입어요", past: "갈아입었어요", politeStem: "갈아입어", stem: "갈아입", lForm: "갈아입을",
    pastModifier: "갈아입은", presentModifier: "갈아입는", ifForm: "갈아입으면", command: "갈아입으세요",
  }, { objectTags: ["clothing"], blockedPatterns: [17, 22] }),
  action("rain", "비가 오다", "rain", "rained", "raining", {
    present: "와요", past: "왔어요", politeStem: "와", stem: "오", lForm: "올",
    pastModifier: "온", presentModifier: "오는", ifForm: "오면", command: "오세요",
  }, { noObject: true, fixedSubjectKorean: "비가", fixedSubjectEnglish: "it", safePatterns: WEATHER_SAFE_PATTERNS, tags: ["weather"] }),
  action("snow", "눈이 오다", "snow", "snowed", "snowing", {
    present: "와요", past: "왔어요", politeStem: "와", stem: "오", lForm: "올",
    pastModifier: "온", presentModifier: "오는", ifForm: "오면", command: "오세요",
  }, { noObject: true, fixedSubjectKorean: "눈이", fixedSubjectEnglish: "it", safePatterns: WEATHER_SAFE_PATTERNS, tags: ["weather"] }),
  action("wind-blow", "바람이 불다", "be windy", "was windy", "being windy", {
    present: "불어요", past: "불었어요", politeStem: "불어", stem: "불", lForm: "불",
    pastModifier: "분", presentModifier: "부는", ifForm: "불면", command: "부세요",
  }, { noObject: true, fixedSubjectKorean: "바람이", fixedSubjectEnglish: "it", safePatterns: WEATHER_SAFE_PATTERNS, tags: ["weather"] }),
  action("depart", "떠나다", "leave", "left", "leaving", {
    present: "떠나요", past: "떠났어요", politeStem: "떠나", stem: "떠나", lForm: "떠날",
    pastModifier: "떠난", presentModifier: "떠나는", ifForm: "떠나면", command: "떠나세요",
  }, { noObject: true, actionFrame: "motion", blockedPatterns: PURE_MOTION_BLOCKED }),
  action("fasten", "차다", "fasten / wear", "fastened", "fastening", {
    present: "차요", past: "찼어요", politeStem: "차", stem: "차", lForm: "찰",
    pastModifier: "찬", presentModifier: "차는", ifForm: "차면", command: "차세요",
  }, { objectTags: ["accessory"] }),
  action("wrap-around", "두르다", "wrap around / wear", "wrapped around", "wrapping around", {
    present: "둘러요", past: "둘렀어요", politeStem: "둘러", stem: "두르", lForm: "두를",
    pastModifier: "두른", presentModifier: "두르는", ifForm: "두르면", command: "두르세요",
  }, { objectTags: ["accessory", "clothing"] }),
  action("wear-accessory", "하다 (착용)", "wear", "wore", "wearing", {
    present: "해요", past: "했어요", politeStem: "해", stem: "하", lForm: "할",
    pastModifier: "한", presentModifier: "하는", ifForm: "하면", command: "하세요",
  }, { objectTags: ["accessory"], blockedPatterns: [22] }),
  action("wear-head", "쓰다 (착용)", "wear on the head/face", "wore", "wearing", {
    present: "써요", past: "썼어요", politeStem: "써", stem: "쓰", lForm: "쓸",
    pastModifier: "쓴", presentModifier: "쓰는", ifForm: "쓰면", command: "쓰세요",
  }, { objectTags: ["headwear", "eyewear", "accessory"], blockedPatterns: [22] }),
  action("wear-body", "입다", "wear clothes", "wore", "wearing", {
    present: "입어요", past: "입었어요", politeStem: "입어", stem: "입", lForm: "입을",
    pastModifier: "입은", presentModifier: "입는", ifForm: "입으면", command: "입으세요",
  }, { objectTags: ["clothing"], blockedPatterns: [22] }),
  action("wear-feet", "신다", "wear shoes/socks", "wore", "wearing", {
    present: "신어요", past: "신었어요", politeStem: "신어", stem: "신", lForm: "신을",
    pastModifier: "신은", presentModifier: "신는", ifForm: "신으면", command: "신으세요",
  }, { objectTags: ["footwear"], blockedPatterns: [22] }),
  noObjectHadaAction("burp", "트림하다", "burp", "burped", "burping", { blockedPatterns: [17, 22] }),
  action("grind-teeth", "이 갈다", "grind one's teeth", "ground one's teeth", "grinding one's teeth", {
    present: "이를 갈아요", past: "이를 갈았어요", politeStem: "이를 갈아", stem: "이를 갈", lForm: "이를 갈",
    pastModifier: "이를 간", presentModifier: "이를 가는", ifForm: "이를 갈면", command: "이를 가세요",
  }, { noObject: true, tags: ["body"], blockedPatterns: [17, 22] }),
  action("clap", "박수치다", "clap", "clapped", "clapping", {
    present: "박수쳐요", past: "박수쳤어요", politeStem: "박수쳐", stem: "박수치", lForm: "박수칠",
    pastModifier: "박수친", presentModifier: "박수치는", ifForm: "박수치면", command: "박수치세요",
  }, { noObject: true, blockedPatterns: [17, 22] }),
  action("whistle", "휘파람 불다", "whistle", "whistled", "whistling", {
    present: "휘파람 불어요", past: "휘파람 불었어요", politeStem: "휘파람 불어", stem: "휘파람 불", lForm: "휘파람 불",
    pastModifier: "휘파람 분", presentModifier: "휘파람 부는", ifForm: "휘파람 불면", command: "휘파람 부세요",
  }, { noObject: true, blockedPatterns: [17, 22] }),
  action("fart", "방귀끼다", "fart", "farted", "farting", {
    present: "방귀껴요", past: "방귀꼈어요", politeStem: "방귀껴", stem: "방귀끼", lForm: "방귀낄",
    pastModifier: "방귀낀", presentModifier: "방귀끼는", ifForm: "방귀끼면", command: "방귀끼세요",
  }, { noObject: true, blockedPatterns: [17, 22] }),
  action("sigh", "한숨 쉬다", "sigh", "sighed", "sighing", {
    present: "한숨 쉬어요", past: "한숨 쉬었어요", politeStem: "한숨 쉬어", stem: "한숨 쉬", lForm: "한숨 쉴",
    pastModifier: "한숨 쉰", presentModifier: "한숨 쉬는", ifForm: "한숨 쉬면", command: "한숨 쉬세요",
  }, { noObject: true, blockedPatterns: [17, 22] }),
  action("snore", "코 골다", "snore", "snored", "snoring", {
    present: "코 골아요", past: "코 골았어요", politeStem: "코 골아", stem: "코 골", lForm: "코 골",
    pastModifier: "코 곤", presentModifier: "코 고는", ifForm: "코 골면", command: "코 고세요",
  }, { noObject: true, blockedPatterns: [17, 22] }),
  noObjectHadaAction("sneeze", "재채기하다", "sneeze", "sneezed", "sneezing", { tags: ["health"], blockedPatterns: [17, 22] }),
  noObjectHadaAction("yawn", "하품하다", "yawn", "yawned", "yawning", { blockedPatterns: [17, 22] }),
  action("not-feel-good", "몸이 안 좋다", "not feel well", "did not feel well", "not feeling well", {
    present: "몸이 안 좋아요", past: "몸이 안 좋았어요", politeStem: "몸이 안 좋아", stem: "몸이 안 좋", lForm: "몸이 안 좋을",
    pastModifier: "몸이 안 좋았던", presentModifier: "몸이 안 좋은", ifForm: "몸이 안 좋으면", command: "몸이 안 좋으세요",
  }, { noObject: true, tags: ["health"], blockedPatterns: [13, 15, 16, 17, 19, 20, 22, 31, 47, 59] }),
  action("do-that", "그러다", "do that", "did that", "doing that", {
    present: "그래요", past: "그랬어요", politeStem: "그래", stem: "그러", lForm: "그럴",
    pastModifier: "그런", presentModifier: "그러는", ifForm: "그러면", command: "그러세요",
  }, { noObject: true, tags: ["demonstrative"], blockedPatterns: [17, 22] }),
  action("do-this", "이러다", "do this", "did this", "doing this", {
    present: "이래요", past: "이랬어요", politeStem: "이래", stem: "이러", lForm: "이럴",
    pastModifier: "이런", presentModifier: "이러는", ifForm: "이러면", command: "이러세요",
  }, { noObject: true, tags: ["demonstrative"], blockedPatterns: [17, 22] }),
];

const adjectiveRows = [
  adjective("bad", "나쁘다", "bad", ["thing", "person", "place", "weather", "abstract"], {
    present: "나빠요", past: "나빴어요", exclaim: "나쁘네요", right: "나쁘죠?", futureGuess: "나쁘겠어요",
    connective: "나빠서", since: "나쁘니까", but: "나쁘지만", ifForm: "나쁘면", background: "나쁜데",
    becauseYouSee: "나쁘거든요", asYouKnow: "나쁘잖아요", evenIf: "나빠도", looks: "나빠 보여요",
    became: "나빠졌어요", apparently: "나쁜가 봐요",
  }),
  adjective("good", "좋다", "good", ["thing", "person", "place", "weather", "abstract", "food", "drink"], {
    present: "좋아요", past: "좋았어요", exclaim: "좋네요", right: "좋죠?", futureGuess: "좋겠어요",
    connective: "좋아서", since: "좋으니까", but: "좋지만", ifForm: "좋으면", background: "좋은데",
    becauseYouSee: "좋거든요", asYouKnow: "좋잖아요", evenIf: "좋아도", looks: "좋아 보여요",
    became: "좋아졌어요", apparently: "좋은가 봐요",
  }),
  adjective("busy", "바쁘다", "busy", ["person"], {
    present: "바빠요", past: "바빴어요", exclaim: "바쁘네요", right: "바쁘죠?", futureGuess: "바쁘겠어요",
    connective: "바빠서", since: "바쁘니까", but: "바쁘지만", ifForm: "바쁘면", background: "바쁜데",
    becauseYouSee: "바쁘거든요", asYouKnow: "바쁘잖아요", evenIf: "바빠도", looks: "바빠 보여요",
    became: "바빠졌어요", apparently: "바쁜가 봐요",
  }),
  hadaAdjective("tired", "피곤하다", "tired", ["person"]),
  adjective("dislike", "싫다", "bad/unpleasant", ["thing", "person", "food", "drink", "activity"], {
    present: "싫어요", past: "싫었어요", exclaim: "싫네요", right: "싫죠?", futureGuess: "싫겠어요",
    connective: "싫어서", since: "싫으니까", but: "싫지만", ifForm: "싫으면", background: "싫은데",
    becauseYouSee: "싫거든요", asYouKnow: "싫잖아요", evenIf: "싫어도", looks: "싫어 보여요",
    became: "싫어졌어요", apparently: "싫은가 봐요",
  }, { blockedPatterns: [55, 56] }),
  adjective("exist", "있다", "exist / be there", ["thing", "person", "place", "time", "abstract"], {
    present: "있어요", past: "있었어요", exclaim: "있네요", right: "있죠?", futureGuess: "있겠어요",
    connective: "있어서", since: "있으니까", but: "있지만", ifForm: "있으면", background: "있는데",
    becauseYouSee: "있거든요", asYouKnow: "있잖아요", evenIf: "있어도", looks: "있어 보여요",
    became: "있어졌어요", apparently: "있나 봐요",
  }, { blockedPatterns: [55, 56], enabled: false }),
  adjective("not-exist", "없다", "not exist / not have", ["thing", "person", "place", "time", "abstract"], {
    present: "없어요", past: "없었어요", exclaim: "없네요", right: "없죠?", futureGuess: "없겠어요",
    connective: "없어서", since: "없으니까", but: "없지만", ifForm: "없으면", background: "없는데",
    becauseYouSee: "없거든요", asYouKnow: "없잖아요", evenIf: "없어도", looks: "없어 보여요",
    became: "없어졌어요", apparently: "없나 봐요",
  }, { blockedPatterns: [55], enabled: false }),
  adjective("late", "늦다", "late", ["person", "time", "event"], {
    present: "늦어요", past: "늦었어요", exclaim: "늦네요", right: "늦죠?", futureGuess: "늦겠어요",
    connective: "늦어서", since: "늦으니까", but: "늦지만", ifForm: "늦으면", background: "늦는데",
    becauseYouSee: "늦거든요", asYouKnow: "늦잖아요", evenIf: "늦어도", looks: "늦어 보여요",
    became: "늦어졌어요", apparently: "늦나 봐요",
  }),
  adjective("sweet", "달다", "sweet", ["food", "drink"], {
    present: "달아요", past: "달았어요", exclaim: "다네요", right: "달죠?", futureGuess: "달겠어요",
    connective: "달아서", since: "다니까", but: "달지만", ifForm: "달면", background: "단데",
    becauseYouSee: "달거든요", asYouKnow: "달잖아요", evenIf: "달아도", looks: "달아 보여요",
    became: "달아졌어요", apparently: "단가 봐요",
  }),
  adjective("bland", "싱겁다", "bland", ["food"], {
    present: "싱거워요", past: "싱거웠어요", exclaim: "싱겁네요", right: "싱겁죠?", futureGuess: "싱겁겠어요",
    connective: "싱거워서", since: "싱거우니까", but: "싱겁지만", ifForm: "싱거우면", background: "싱거운데",
    becauseYouSee: "싱겁거든요", asYouKnow: "싱겁잖아요", evenIf: "싱거워도", looks: "싱거워 보여요",
    became: "싱거워졌어요", apparently: "싱거운가 봐요",
  }),
  adjective("salty", "짜다", "salty", ["food"], {
    present: "짜요", past: "짰어요", exclaim: "짜네요", right: "짜죠?", futureGuess: "짜겠어요",
    connective: "짜서", since: "짜니까", but: "짜지만", ifForm: "짜면", background: "짠데",
    becauseYouSee: "짜거든요", asYouKnow: "짜잖아요", evenIf: "짜도", looks: "짜 보여요",
    became: "짜졌어요", apparently: "짠가 봐요",
  }),
  adjective("spicy", "맵다", "spicy", ["food"], {
    present: "매워요", past: "매웠어요", exclaim: "맵네요", right: "맵죠?", futureGuess: "맵겠어요",
    connective: "매워서", since: "매우니까", but: "맵지만", ifForm: "매우면", background: "매운데",
    becauseYouSee: "맵거든요", asYouKnow: "맵잖아요", evenIf: "매워도", looks: "매워 보여요",
    became: "매워졌어요", apparently: "매운가 봐요",
  }),
  hadaAdjective("delicious", "맛있다", "delicious", ["food", "drink"], {
    forms: {
      present: "맛있어요", past: "맛있었어요", exclaim: "맛있네요", right: "맛있죠?", futureGuess: "맛있겠어요",
      connective: "맛있어서", since: "맛있으니까", but: "맛있지만", ifForm: "맛있으면", background: "맛있는데",
      becauseYouSee: "맛있거든요", asYouKnow: "맛있잖아요", evenIf: "맛있어도", looks: "맛있어 보여요",
      became: "맛있어졌어요", apparently: "맛있나 봐요",
    },
  }),
  adjective("many", "많다", "many/much", ["thing", "person", "abstract", "time", "money"], {
    present: "많아요", past: "많았어요", exclaim: "많네요", right: "많죠?", futureGuess: "많겠어요",
    connective: "많아서", since: "많으니까", but: "많지만", ifForm: "많으면", background: "많은데",
    becauseYouSee: "많거든요", asYouKnow: "많잖아요", evenIf: "많아도", looks: "많아 보여요",
    became: "많아졌어요", apparently: "많은가 봐요",
  }),
  adjective("pretty", "예쁘다", "pretty", ["person", "thing", "place"], {
    present: "예뻐요", past: "예뻤어요", exclaim: "예쁘네요", right: "예쁘죠?", futureGuess: "예쁘겠어요",
    connective: "예뻐서", since: "예쁘니까", but: "예쁘지만", ifForm: "예쁘면", background: "예쁜데",
    becauseYouSee: "예쁘거든요", asYouKnow: "예쁘잖아요", evenIf: "예뻐도", looks: "예뻐 보여요",
    became: "예뻐졌어요", apparently: "예쁜가 봐요",
  }),
  adjective("cool", "멋있다", "cool", ["person", "thing", "place"], {
    present: "멋있어요", past: "멋있었어요", exclaim: "멋있네요", right: "멋있죠?", futureGuess: "멋있겠어요",
    connective: "멋있어서", since: "멋있으니까", but: "멋있지만", ifForm: "멋있으면", background: "멋있는데",
    becauseYouSee: "멋있거든요", asYouKnow: "멋있잖아요", evenIf: "멋있어도", looks: "멋있어 보여요",
    became: "멋있어졌어요", apparently: "멋있나 봐요",
  }),
  adjective("handsome", "잘생기다", "handsome", ["person"], {
    present: "잘생겼어요", past: "잘생겼었어요", exclaim: "잘생겼네요", right: "잘생겼죠?", futureGuess: "잘생겼겠어요",
    connective: "잘생겨서", since: "잘생겼으니까", but: "잘생겼지만", ifForm: "잘생기면", background: "잘생겼는데",
    becauseYouSee: "잘생겼거든요", asYouKnow: "잘생겼잖아요", evenIf: "잘생겨도", looks: "잘생겨 보여요",
    became: "잘생겨졌어요", apparently: "잘생겼나 봐요",
  }),
  adjective("big", "크다", "big", ["thing", "place", "person"], {
    present: "커요", past: "컸어요", exclaim: "크네요", right: "크죠?", futureGuess: "크겠어요",
    connective: "커서", since: "크니까", but: "크지만", ifForm: "크면", background: "큰데",
    becauseYouSee: "크거든요", asYouKnow: "크잖아요", evenIf: "커도", looks: "커 보여요",
    became: "커졌어요", apparently: "큰가 봐요",
  }),
  adjective("small", "작다", "small", ["thing", "place", "person"], {
    present: "작아요", past: "작았어요", exclaim: "작네요", right: "작죠?", futureGuess: "작겠어요",
    connective: "작아서", since: "작으니까", but: "작지만", ifForm: "작으면", background: "작은데",
    becauseYouSee: "작거든요", asYouKnow: "작잖아요", evenIf: "작아도", looks: "작아 보여요",
    became: "작아졌어요", apparently: "작은가 봐요",
  }),
  hadaAdjective("convenient", "편리하다", "convenient", ["thing", "place"]),
  hadaAdjective("inconvenient", "불편하다", "inconvenient", ["thing", "place", "person"]),
  hadaAdjective("famous", "유명하다", "famous", ["person", "place", "thing"]),
  hadaAdjective("healthy", "건강하다", "healthy", ["person"]),
  adjective("better", "낫다", "better / recovered", ["person", "health"], {
    present: "나아요", past: "나았어요", exclaim: "낫네요", right: "낫죠?", futureGuess: "낫겠어요",
    connective: "나아서", since: "나으니까", but: "낫지만", ifForm: "나으면", background: "나은데",
    becauseYouSee: "낫거든요", asYouKnow: "낫잖아요", evenIf: "나아도", looks: "나아 보여요",
    became: "나아졌어요", apparently: "나은가 봐요",
  }),
  hadaAdjective("quiet", "조용하다", "quiet", ["place", "person"]),
  hadaAdjective("noisy", "시끄럽다", "noisy", ["place", "person"], {
    forms: {
      present: "시끄러워요", past: "시끄러웠어요", exclaim: "시끄럽네요", right: "시끄럽죠?", futureGuess: "시끄럽겠어요",
      connective: "시끄러워서", since: "시끄러우니까", but: "시끄럽지만", ifForm: "시끄러우면", background: "시끄러운데",
      becauseYouSee: "시끄럽거든요", asYouKnow: "시끄럽잖아요", evenIf: "시끄러워도", looks: "시끄러워 보여요",
      became: "시끄러워졌어요", apparently: "시끄러운가 봐요",
    },
  }),
  hadaAdjective("complicated", "복잡하다", "complicated/crowded", ["place", "abstract"]),
  hadaAdjective("simple", "단순하다", "simple", ["thing", "abstract"]),
  adjective("near", "가깝다", "near / close", ["place", "thing"], {
    present: "가까워요", past: "가까웠어요", exclaim: "가깝네요", right: "가깝죠?", futureGuess: "가깝겠어요",
    connective: "가까워서", since: "가까우니까", but: "가깝지만", ifForm: "가까우면", background: "가까운데",
    becauseYouSee: "가깝거든요", asYouKnow: "가깝잖아요", evenIf: "가까워도", looks: "가까워 보여요",
    became: "가까워졌어요", apparently: "가까운가 봐요",
  }),
  adjective("far", "멀다", "far", ["place", "thing"], {
    present: "멀어요", past: "멀었어요", exclaim: "머네요", right: "멀죠?", futureGuess: "멀겠어요",
    connective: "멀어서", since: "머니까", but: "멀지만", ifForm: "멀면", background: "먼데",
    becauseYouSee: "멀거든요", asYouKnow: "멀잖아요", evenIf: "멀어도", looks: "멀어 보여요",
    became: "멀어졌어요", apparently: "먼가 봐요",
  }),
  adjective("like-that", "그렇다", "be like that", ["thing", "place", "abstract"], {
    present: "그래요", past: "그랬어요", exclaim: "그렇네요", right: "그렇죠?", futureGuess: "그렇겠어요",
    connective: "그래서", since: "그러니까", but: "그렇지만", ifForm: "그러면", background: "그런데",
    becauseYouSee: "그렇거든요", asYouKnow: "그렇잖아요", evenIf: "그래도", looks: "그래 보여요",
    became: "그렇게 됐어요", apparently: "그런가 봐요",
  }, { blockedPatterns: [55, 56] }),
  adjective("like-this", "이렇다", "be like this", ["thing", "place", "abstract"], {
    present: "이래요", past: "이랬어요", exclaim: "이렇네요", right: "이렇죠?", futureGuess: "이렇겠어요",
    connective: "이래서", since: "이러니까", but: "이렇지만", ifForm: "이러면", background: "이런데",
    becauseYouSee: "이렇거든요", asYouKnow: "이렇잖아요", evenIf: "이래도", looks: "이래 보여요",
    became: "이렇게 됐어요", apparently: "이런가 봐요",
  }, { blockedPatterns: [55, 56] }),
];

const edibleNouns = [nounId("food"), nounId("kimchi")];
const drinkableNouns = [nounId("water")];
const consumableNouns = [...edibleNouns, ...drinkableNouns];
const requestItemNouns = [
  nounId("water"),
  nounId("gift"),
  nounId("item"),
  nounId("food"),
  nounId("kimchi"),
  nounId("letter"),
];
const activityNouns = [
  nounId("work"),
  nounId("exercise"),
  nounId("practice"),
  nounId("cooking"),
  nounId("laundry"),
  nounId("dishes"),
];
const mediaNouns = [nounId("movie"), nounId("music"), nounId("korean-language")];
const transportNouns = [nounId("bus"), nounId("bus-from"), nounId("subway")];
const rideTransportNouns = [nounId("bus"), nounId("subway")];
const getOffTransportNouns = [nounId("bus-from")];
const transferTransportNouns = [nounId("bus"), nounId("subway")];
const placeNouns = [
  nounId("place"),
  nounId("school-destination"),
  nounId("home-destination"),
  nounId("office-place"),
  nounId("korea-place"),
  nounId("cafe-place"),
  nounId("church"),
  nounId("dining-room"),
  nounId("kitchen"),
  nounId("bathroom"),
  nounId("bedroom"),
  nounId("living-room"),
];
const jobNouns = [
  nounId("tour-guide"),
  nounId("civil-servant"),
  nounId("office-worker"),
  nounId("police-officer"),
  nounId("doctor"),
  nounId("nurse"),
  nounId("chef"),
  nounId("business-owner"),
  nounId("hairdresser"),
  nounId("movie-star"),
  nounId("engineer"),
];
const churchRoleNouns = [
  nounId("pupil"),
  nounId("deacon"),
  nounId("elder"),
  nounId("pastor"),
  nounId("choir"),
];
const personNouns = [nounId("friend"), nounId("teacher"), ...jobNouns, ...churchRoleNouns];
const clockTimeNouns = [nounId("evening"), nounId("noon"), nounId("midnight"), nounId("dawn")];
const seasonNouns = [nounId("spring"), nounId("summer"), nounId("autumn"), nounId("winter")];
const dayNouns = [
  nounId("monday"),
  nounId("tuesday"),
  nounId("wednesday"),
  nounId("thursday"),
  nounId("friday"),
  nounId("saturday"),
  nounId("sunday"),
];
const pathNouns = [nounId("road"), nounId("sidewalk"), nounId("road-paved")];
const travelThingNouns = [
  nounId("camera"),
  nounId("luggage"),
  nounId("map"),
  nounId("backpack"),
  nounId("suitcase"),
  nounId("ticket"),
  nounId("passport"),
];
const furnitureNouns = [
  nounId("table"),
  nounId("sofa"),
  nounId("bed"),
  nounId("closet"),
  nounId("bench"),
  nounId("chair"),
  nounId("desk"),
  nounId("pulpit"),
];
const structureNouns = [
  nounId("wall"),
  nounId("ceiling"),
  nounId("floor"),
  nounId("window"),
  nounId("door"),
  nounId("sink"),
];
const roomPlaceNouns = [
  nounId("dining-room"),
  nounId("kitchen"),
  nounId("bathroom"),
  nounId("bedroom"),
  nounId("living-room"),
];
const natureNouns = [
  nounId("wind"),
  nounId("sun"),
  nounId("cloud"),
  nounId("grass"),
  nounId("flower"),
  nounId("tree"),
];
const outdoorThingNouns = [
  nounId("mailbox"),
  nounId("streetlight"),
  nounId("bench"),
];
const churchThingNouns = [
  nounId("baptism"),
  nounId("communion"),
  nounId("offering"),
  nounId("pulpit"),
  nounId("cross"),
  nounId("hymnal"),
  nounId("prayer"),
  nounId("bible"),
];
const schoolOfficeNouns = [
  nounId("whiteboard"),
  nounId("file-folder"),
  nounId("stapler"),
  nounId("notebook"),
  nounId("pencil"),
  nounId("pen"),
  nounId("paper"),
  nounId("printer"),
  nounId("monitor"),
  nounId("mouse"),
  nounId("keyboard"),
  nounId("laptop"),
  nounId("computer"),
  nounId("chair"),
  nounId("desk"),
];
const kitchenToolNouns = [
  nounId("rice-cooker"),
  nounId("dish-soap"),
  nounId("microwave"),
  nounId("refrigerator"),
  nounId("cutting-board"),
  nounId("pan"),
  nounId("pot"),
  nounId("mug"),
  nounId("cup"),
  nounId("bowl"),
  nounId("plate"),
  nounId("knife"),
  nounId("fork"),
  nounId("spoon"),
];
const bodyClothingNouns = [
  nounId("raincoat"),
  nounId("apron"),
  nounId("uniform"),
  nounId("pajamas"),
  nounId("bra"),
  nounId("lingerie"),
  nounId("thermal-underwear"),
  nounId("undershirt"),
  nounId("briefs-panties"),
  nounId("underwear"),
  nounId("suit"),
  nounId("dress"),
  nounId("skirt"),
  nounId("jeans"),
  nounId("jacket"),
  nounId("t-shirt"),
  nounId("shorts"),
  nounId("pants"),
  nounId("shirt"),
  nounId("dress-shirt"),
  nounId("clothes"),
];
const accessoryNouns = [
  nounId("watch"),
  nounId("earrings"),
  nounId("necklace"),
  nounId("ring"),
];
const wrapAccessoryNouns = [nounId("scarf")];
const headwearNouns = [nounId("hat")];
const eyewearNouns = [nounId("glasses")];
const footwearNouns = [
  nounId("socks"),
  nounId("rain-boots"),
  nounId("boots"),
  nounId("dress-shoes"),
  nounId("shoes"),
  nounId("tennis-shoes"),
];
const clothingAndAccessoryNouns = [
  ...bodyClothingNouns,
  ...accessoryNouns,
  ...wrapAccessoryNouns,
  ...headwearNouns,
  ...eyewearNouns,
  ...footwearNouns,
];
const bodyPartNouns = [
  nounId("cheek"),
  nounId("forehead"),
  nounId("thigh"),
  nounId("calf"),
  nounId("ankle"),
  nounId("heel"),
  nounId("sole"),
  nounId("toe"),
  nounId("toenail"),
  nounId("finger"),
  nounId("fingernail"),
  nounId("wrist"),
  nounId("elbow"),
  nounId("palm"),
  nounId("armpit"),
  nounId("chest"),
  nounId("belly-button"),
  nounId("chin"),
  nounId("eyebrows"),
  nounId("eyes"),
  nounId("mind"),
  nounId("heart"),
  nounId("head-hair"),
  nounId("teeth"),
  nounId("shoulder"),
  nounId("stomach"),
  nounId("face"),
  nounId("foot"),
  nounId("knee"),
  nounId("ear"),
  nounId("leg"),
  nounId("mouth-lips"),
  nounId("arm"),
  nounId("neck"),
  nounId("hand"),
];
const portableThingNouns = [
  ...travelThingNouns,
  nounId("reservation"),
  nounId("cross"),
  nounId("hymnal"),
  nounId("bible"),
  ...schoolOfficeNouns.filter((id) => ![nounId("printer"), nounId("desk")].includes(id)),
  ...kitchenToolNouns.filter((id) => ![nounId("refrigerator")].includes(id)),
  ...clothingAndAccessoryNouns,
];
const buyableThingNouns = [
  ...travelThingNouns.filter((id) => id !== nounId("passport") && id !== nounId("luggage")),
  ...furnitureNouns,
  nounId("window"),
  nounId("door"),
  nounId("flower"),
  nounId("cross"),
  nounId("hymnal"),
  nounId("bible"),
  ...schoolOfficeNouns,
  ...kitchenToolNouns,
  ...clothingAndAccessoryNouns,
];
const giftableThingNouns = [
  nounId("map"),
  nounId("ticket"),
  nounId("flower"),
  nounId("cross"),
  nounId("hymnal"),
  nounId("bible"),
  nounId("notebook"),
  nounId("pencil"),
  nounId("pen"),
  nounId("paper"),
];
const organizableThingNouns = [
  nounId("luggage"),
  nounId("backpack"),
  nounId("suitcase"),
  nounId("closet"),
  ...schoolOfficeNouns,
  ...kitchenToolNouns,
];
const disposableThingNouns = [
  nounId("paper"),
  nounId("dish-soap"),
  nounId("ticket"),
];
const tasteAdjectives = [
  adjectiveId("sweet"),
  adjectiveId("bland"),
  adjectiveId("salty"),
  adjectiveId("spicy"),
  adjectiveId("delicious"),
];
const basicQualityAdjectives = [
  adjectiveId("bad"),
  adjectiveId("good"),
  adjectiveId("dislike"),
];
const personAdjectives = [
  ...basicQualityAdjectives,
  adjectiveId("busy"),
  adjectiveId("tired"),
  adjectiveId("late"),
  adjectiveId("pretty"),
  adjectiveId("cool"),
  adjectiveId("handsome"),
  adjectiveId("famous"),
  adjectiveId("healthy"),
  adjectiveId("better"),
  adjectiveId("quiet"),
  adjectiveId("noisy"),
];
const placeAdjectives = [
  adjectiveId("bad"),
  adjectiveId("good"),
  adjectiveId("pretty"),
  adjectiveId("cool"),
  adjectiveId("big"),
  adjectiveId("small"),
  adjectiveId("convenient"),
  adjectiveId("inconvenient"),
  adjectiveId("famous"),
  adjectiveId("quiet"),
  adjectiveId("noisy"),
  adjectiveId("complicated"),
];
const thingAdjectives = [
  adjectiveId("bad"),
  adjectiveId("good"),
  adjectiveId("dislike"),
  adjectiveId("big"),
  adjectiveId("small"),
  adjectiveId("convenient"),
  adjectiveId("inconvenient"),
  adjectiveId("simple"),
];
const foodAdjectives = [
  ...basicQualityAdjectives,
  ...tasteAdjectives,
];
const activityAdjectives = [
  ...basicQualityAdjectives,
  adjectiveId("complicated"),
  adjectiveId("simple"),
];
const transportAdjectives = [
  adjectiveId("bad"),
  adjectiveId("good"),
  adjectiveId("big"),
  adjectiveId("small"),
  adjectiveId("convenient"),
  adjectiveId("inconvenient"),
];
const clothingAdjectives = [
  adjectiveId("bad"),
  adjectiveId("good"),
  adjectiveId("pretty"),
  adjectiveId("cool"),
  adjectiveId("big"),
  adjectiveId("small"),
  adjectiveId("convenient"),
  adjectiveId("inconvenient"),
];
const bodyAdjectives = [
  adjectiveId("bad"),
  adjectiveId("good"),
  adjectiveId("pretty"),
  adjectiveId("big"),
  adjectiveId("small"),
  adjectiveId("healthy"),
  adjectiveId("better"),
];
const allActionIds = actionRows.map((item) => item.id);

function uniqueValues(...lists) {
  return [...new Set(lists.flat().filter(Boolean))];
}

const conservativeNounRules = {};

function addNounRules(nounIds, rule) {
  for (const id of nounIds) {
    const current = conservativeNounRules[id] ?? {};
    conservativeNounRules[id] = {
      safeActionIds: uniqueValues(current.safeActionIds, rule.safeActionIds),
      blockedActionIds: uniqueValues(current.blockedActionIds, rule.blockedActionIds),
      safeAdjectiveIds: uniqueValues(current.safeAdjectiveIds, rule.safeAdjectiveIds),
      blockedAdjectiveIds: uniqueValues(current.blockedAdjectiveIds, rule.blockedAdjectiveIds),
    };
  }
}

addNounRules(personNouns, {
  safeActionIds: [
    actionId("meet"),
    actionId("invite"),
    actionId("contact"),
    actionId("congratulate"),
    actionId("ask"),
  ],
  safeAdjectiveIds: personAdjectives,
});

addNounRules(activityNouns, {
  safeActionIds: [actionId("do"), actionId("start")],
  safeAdjectiveIds: activityAdjectives,
});
addNounRules([nounId("practice")], {
  safeActionIds: [actionId("do"), actionId("start"), actionId("practice")],
});
addNounRules([nounId("laundry")], {
  safeActionIds: [actionId("do"), actionId("do-laundry")],
});
addNounRules([nounId("dishes")], {
  safeActionIds: [actionId("do"), actionId("wash-dishes")],
});

addNounRules(edibleNouns, {
  safeActionIds: [
    actionId("eat"),
    actionId("cook"),
    actionId("make"),
    actionId("buy"),
    actionId("prepare"),
    actionId("bring"),
    actionId("take"),
    actionId("give-honorific"),
  ],
  safeAdjectiveIds: foodAdjectives,
});
addNounRules(drinkableNouns, {
  safeActionIds: [
    actionId("drink"),
    actionId("buy"),
    actionId("bring"),
    actionId("take"),
    actionId("water-plant"),
  ],
  safeAdjectiveIds: [
    adjectiveId("bad"),
    adjectiveId("good"),
    adjectiveId("dislike"),
    adjectiveId("sweet"),
    adjectiveId("delicious"),
  ],
});

addNounRules([nounId("gift")], {
  safeActionIds: [
    actionId("buy"),
    actionId("bring"),
    actionId("take"),
    actionId("give-honorific"),
  ],
  safeAdjectiveIds: thingAdjectives,
});
addNounRules([nounId("item")], {
  safeActionIds: [
    actionId("buy"),
    actionId("bring"),
    actionId("take"),
    actionId("give-honorific"),
    actionId("make"),
    actionId("organize"),
    actionId("throw-away"),
  ],
  safeAdjectiveIds: thingAdjectives,
});
addNounRules(buyableThingNouns, {
  safeActionIds: [actionId("buy")],
  safeAdjectiveIds: thingAdjectives,
});
addNounRules(portableThingNouns, {
  safeActionIds: [actionId("bring"), actionId("take")],
  safeAdjectiveIds: thingAdjectives,
});
addNounRules(giftableThingNouns, {
  safeActionIds: [actionId("give-honorific")],
  safeAdjectiveIds: thingAdjectives,
});
addNounRules(organizableThingNouns, {
  safeActionIds: [actionId("organize")],
  safeAdjectiveIds: thingAdjectives,
});
addNounRules(disposableThingNouns, {
  safeActionIds: [actionId("throw-away")],
  safeAdjectiveIds: [adjectiveId("bad"), adjectiveId("simple")],
});
addNounRules(bodyClothingNouns, {
  safeActionIds: [actionId("wear-body"), actionId("buy"), actionId("bring"), actionId("take")],
  safeAdjectiveIds: clothingAdjectives,
});
addNounRules(accessoryNouns, {
  safeActionIds: [
    actionId("wear-accessory"),
    actionId("fasten"),
    actionId("buy"),
    actionId("bring"),
    actionId("take"),
  ],
  safeAdjectiveIds: clothingAdjectives,
});
addNounRules(wrapAccessoryNouns, {
  safeActionIds: [actionId("wrap-around"), actionId("buy"), actionId("bring"), actionId("take")],
  safeAdjectiveIds: clothingAdjectives,
});
addNounRules([...headwearNouns, ...eyewearNouns], {
  safeActionIds: [actionId("wear-head"), actionId("buy"), actionId("bring"), actionId("take")],
  safeAdjectiveIds: clothingAdjectives,
});
addNounRules(footwearNouns, {
  safeActionIds: [actionId("wear-feet"), actionId("buy"), actionId("bring"), actionId("take")],
  safeAdjectiveIds: clothingAdjectives,
});
addNounRules(bodyPartNouns, {
  safeAdjectiveIds: bodyAdjectives,
});
addNounRules(furnitureNouns, {
  safeAdjectiveIds: [
    adjectiveId("bad"),
    adjectiveId("good"),
    adjectiveId("big"),
    adjectiveId("small"),
    adjectiveId("convenient"),
    adjectiveId("inconvenient"),
  ],
});
addNounRules(structureNouns, {
  safeAdjectiveIds: [
    adjectiveId("bad"),
    adjectiveId("good"),
    adjectiveId("big"),
    adjectiveId("small"),
  ],
});
addNounRules(roomPlaceNouns, {
  safeAdjectiveIds: placeAdjectives,
});
addNounRules(natureNouns, {
  safeAdjectiveIds: [
    adjectiveId("bad"),
    adjectiveId("good"),
    adjectiveId("pretty"),
    adjectiveId("big"),
    adjectiveId("small"),
  ],
});
addNounRules(outdoorThingNouns, {
  safeAdjectiveIds: [
    adjectiveId("bad"),
    adjectiveId("good"),
    adjectiveId("big"),
    adjectiveId("small"),
    adjectiveId("pretty"),
  ],
});
addNounRules(churchThingNouns, {
  safeAdjectiveIds: [
    adjectiveId("bad"),
    adjectiveId("good"),
    adjectiveId("famous"),
    adjectiveId("big"),
    adjectiveId("small"),
  ],
});
addNounRules([nounId("offering")], {
  safeActionIds: [actionId("gather")],
  safeAdjectiveIds: [adjectiveId("many")],
});
addNounRules([nounId("prayer")], {
  safeActionIds: [actionId("do")],
  safeAdjectiveIds: activityAdjectives,
});
addNounRules([nounId("letter")], {
  safeActionIds: [
    actionId("write"),
    actionId("bring"),
    actionId("take"),
    actionId("give-honorific"),
  ],
  safeAdjectiveIds: thingAdjectives,
});
addNounRules([nounId("clothes")], {
  safeActionIds: [
    actionId("buy"),
    actionId("bring"),
    actionId("take"),
    actionId("organize"),
    actionId("change-clothes"),
  ],
  safeAdjectiveIds: thingAdjectives,
});
addNounRules([nounId("trash")], {
  safeActionIds: [actionId("throw-away"), actionId("organize")],
  safeAdjectiveIds: [adjectiveId("bad")],
});
addNounRules([nounId("plant")], {
  safeActionIds: [actionId("water-potted-plant")],
  safeAdjectiveIds: [adjectiveId("bad"), adjectiveId("good"), adjectiveId("pretty")],
});

addNounRules([nounId("phone-call")], {
  safeActionIds: [actionId("answer-phone")],
});
addNounRules([nounId("contact")], {
  safeActionIds: [actionId("contact")],
});
addNounRules([nounId("question")], {
  safeActionIds: [actionId("ask"), actionId("write")],
});
addNounRules([nounId("meeting")], {
  safeActionIds: [actionId("prepare"), actionId("decide")],
  safeAdjectiveIds: [adjectiveId("bad"), adjectiveId("good"), adjectiveId("late")],
});
addNounRules([nounId("fee"), nounId("money")], {
  safeActionIds: [actionId("gather")],
  safeAdjectiveIds: [adjectiveId("many")],
});

addNounRules([nounId("movie")], {
  safeActionIds: [actionId("watch")],
  safeAdjectiveIds: [
    adjectiveId("bad"),
    adjectiveId("good"),
    adjectiveId("dislike"),
    adjectiveId("famous"),
  ],
});
addNounRules([nounId("music")], {
  safeActionIds: [actionId("listen")],
  safeAdjectiveIds: [adjectiveId("bad"), adjectiveId("good"), adjectiveId("dislike")],
});
addNounRules([nounId("korean-language")], {
  safeActionIds: [actionId("speak"), actionId("listen"), actionId("practice")],
  safeAdjectiveIds: [adjectiveId("bad"), adjectiveId("good"), adjectiveId("complicated")],
});

addNounRules([nounId("bus")], {
  safeActionIds: [actionId("ride"), actionId("transfer")],
  safeAdjectiveIds: transportAdjectives,
});
addNounRules([nounId("bus-from")], {
  safeActionIds: [actionId("get-off")],
  safeAdjectiveIds: transportAdjectives,
});
addNounRules([nounId("subway")], {
  safeActionIds: [actionId("ride"), actionId("transfer")],
  safeAdjectiveIds: transportAdjectives,
});

addNounRules(pathNouns, {
  safeActionIds: [actionId("cross"), actionId("pass")],
  safeAdjectiveIds: [adjectiveId("bad"), adjectiveId("good"), adjectiveId("big"), adjectiveId("small")],
});
addNounRules([nounId("place")], {
  safeActionIds: [actionId("reserve"), actionId("decide"), actionId("sightsee")],
  safeAdjectiveIds: placeAdjectives,
});
addNounRules([nounId("school-destination"), nounId("office-place")], {
  safeActionIds: [actionId("attend")],
  safeAdjectiveIds: placeAdjectives,
});
addNounRules([nounId("church")], {
  safeActionIds: [actionId("attend"), actionId("sightsee")],
  safeAdjectiveIds: placeAdjectives,
});
addNounRules(roomPlaceNouns, {
  safeAdjectiveIds: placeAdjectives,
});
addNounRules([nounId("korea-place")], {
  safeActionIds: [actionId("travel"), actionId("sightsee")],
  safeAdjectiveIds: placeAdjectives,
});
addNounRules([nounId("cafe-place")], {
  safeActionIds: [actionId("reserve"), actionId("sightsee")],
  safeAdjectiveIds: placeAdjectives,
});
addNounRules([nounId("home-destination")], {
  safeAdjectiveIds: placeAdjectives,
});

addNounRules([nounId("time")], {
  safeActionIds: [actionId("decide")],
  safeAdjectiveIds: [adjectiveId("many"), adjectiveId("late")],
});
addNounRules([...clockTimeNouns, ...seasonNouns, ...dayNouns], {
  blockedActionIds: allActionIds,
  safeAdjectiveIds: [adjectiveId("good"), adjectiveId("bad")],
});

const rowCompatibilityOverrides = {
  [nounId("cooking")]: {
    blockedActionIds: [actionId("buy"), actionId("make")],
    blockedAdjectiveIds: tasteAdjectives,
  },
  [nounId("laundry")]: {
    safeActionIds: [actionId("do"), actionId("do-laundry")],
    blockedAdjectiveIds: tasteAdjectives,
  },
  [nounId("dishes")]: {
    safeActionIds: [actionId("do"), actionId("wash-dishes")],
    blockedAdjectiveIds: tasteAdjectives,
  },
  [nounId("phone-call")]: {
    safeActionIds: [actionId("answer-phone")],
  },
  [nounId("plant")]: {
    safeActionIds: [actionId("water-potted-plant")],
    blockedActionIds: [actionId("water-plant")],
  },
  [actionId("do")]: {
    safeObjectNounIds: [...activityNouns, nounId("prayer")],
  },
  [actionId("watch")]: {
    safeObjectNounIds: [nounId("movie")],
  },
  [actionId("eat")]: {
    safeObjectNounIds: edibleNouns,
  },
  [actionId("drink")]: {
    safeObjectNounIds: drinkableNouns,
  },
  [actionId("make")]: {
    safeObjectNounIds: [...edibleNouns, nounId("gift"), nounId("item")],
  },
  [actionId("cook")]: {
    safeObjectNounIds: edibleNouns,
  },
  [actionId("buy")]: {
    safeObjectNounIds: [
      ...requestItemNouns,
      nounId("movie"),
      nounId("clothes"),
      ...buyableThingNouns,
    ],
  },
  [actionId("start")]: {
    safeObjectNounIds: [nounId("work"), nounId("exercise"), nounId("practice"), nounId("cooking")],
  },
  [actionId("give-honorific")]: {
    safeObjectNounIds: [...requestItemNouns, ...giftableThingNouns],
  },
  [actionId("listen")]: {
    safeObjectNounIds: [nounId("music"), nounId("korean-language")],
  },
  [actionId("travel")]: {
    safeObjectNounIds: placeNouns,
  },
  [actionId("sightsee")]: {
    safeObjectNounIds: placeNouns,
  },
  [actionId("bring")]: {
    safeObjectNounIds: [...requestItemNouns, ...portableThingNouns],
  },
  [actionId("take")]: {
    safeObjectNounIds: [...requestItemNouns, ...portableThingNouns],
  },
  [actionId("ride")]: {
    safeObjectNounIds: rideTransportNouns,
  },
  [actionId("get-off")]: {
    safeObjectNounIds: getOffTransportNouns,
  },
  [actionId("transfer")]: {
    safeObjectNounIds: transferTransportNouns,
  },
  [actionId("write")]: {
    safeObjectNounIds: [nounId("question"), nounId("letter")],
  },
  [actionId("ask")]: {
    safeObjectNounIds: [nounId("question"), ...personNouns],
  },
  [actionId("practice")]: {
    safeObjectNounIds: [nounId("practice"), nounId("korean-language")],
  },
  [actionId("prepare")]: {
    safeObjectNounIds: [nounId("meeting"), nounId("food"), nounId("kimchi"), nounId("gift")],
  },
  [actionId("reserve")]: {
    safeObjectNounIds: [nounId("place"), nounId("office-place"), nounId("cafe-place")],
  },
  [actionId("decide")]: {
    safeObjectNounIds: [nounId("time"), nounId("place"), nounId("meeting")],
  },
  [actionId("contact")]: {
    safeObjectNounIds: [...personNouns, nounId("contact")],
  },
  [actionId("gather")]: {
    safeObjectNounIds: [nounId("fee"), nounId("money"), nounId("offering")],
  },
  [actionId("congratulate")]: {
    safeObjectNounIds: [...personNouns, nounId("meeting")],
  },
  [actionId("organize")]: {
    safeObjectNounIds: [
      nounId("item"),
      nounId("clothes"),
      nounId("trash"),
      ...organizableThingNouns,
    ],
  },
  [actionId("water-plant")]: {
    safeObjectNounIds: [nounId("water")],
  },
  [actionId("throw-away")]: {
    safeObjectNounIds: [nounId("trash"), nounId("item"), ...disposableThingNouns],
  },
  [actionId("change-clothes")]: {
    safeObjectNounIds: [nounId("clothes")],
  },
  [actionId("fasten")]: {
    safeObjectNounIds: accessoryNouns,
  },
  [actionId("wrap-around")]: {
    safeObjectNounIds: wrapAccessoryNouns,
  },
  [actionId("wear-accessory")]: {
    safeObjectNounIds: accessoryNouns,
  },
  [actionId("wear-head")]: {
    safeObjectNounIds: [...headwearNouns, ...eyewearNouns],
  },
  [actionId("wear-body")]: {
    safeObjectNounIds: bodyClothingNouns,
  },
  [actionId("wear-feet")]: {
    safeObjectNounIds: footwearNouns,
  },
  [adjectiveId("sweet")]: {
    safeSubjectNounIds: consumableNouns,
  },
  [adjectiveId("bland")]: {
    safeSubjectNounIds: edibleNouns,
  },
  [adjectiveId("salty")]: {
    safeSubjectNounIds: edibleNouns,
  },
  [adjectiveId("spicy")]: {
    safeSubjectNounIds: edibleNouns,
  },
  [adjectiveId("delicious")]: {
    safeSubjectNounIds: consumableNouns,
  },
  [adjectiveId("busy")]: {
    safeSubjectNounIds: personNouns,
  },
  [adjectiveId("tired")]: {
    safeSubjectNounIds: personNouns,
  },
  [adjectiveId("handsome")]: {
    safeSubjectNounIds: personNouns,
  },
  [adjectiveId("late")]: {
    safeSubjectNounIds: [...personNouns, nounId("time"), nounId("meeting")],
  },
  [adjectiveId("quiet")]: {
    safeSubjectNounIds: [...placeNouns, ...personNouns],
  },
  [adjectiveId("noisy")]: {
    safeSubjectNounIds: [...placeNouns, ...personNouns],
  },
  [adjectiveId("convenient")]: {
    safeSubjectNounIds: [
      ...placeNouns,
      nounId("bus"),
      nounId("subway"),
      nounId("item"),
      ...furnitureNouns,
      ...schoolOfficeNouns,
      ...kitchenToolNouns,
      ...clothingAndAccessoryNouns,
    ],
  },
  [adjectiveId("inconvenient")]: {
    safeSubjectNounIds: [
      ...placeNouns,
      nounId("bus"),
      nounId("subway"),
      nounId("item"),
      ...furnitureNouns,
      ...schoolOfficeNouns,
      ...kitchenToolNouns,
      ...clothingAndAccessoryNouns,
    ],
  },
  [adjectiveId("near")]: {
    safeSubjectNounIds: placeNouns,
  },
  [adjectiveId("far")]: {
    safeSubjectNounIds: placeNouns,
  },
  [adjectiveId("healthy")]: {
    safeSubjectNounIds: [...personNouns, ...bodyPartNouns],
  },
  [adjectiveId("better")]: {
    safeSubjectNounIds: [...personNouns, ...bodyPartNouns],
  },
  [adjectiveId("pretty")]: {
    safeSubjectNounIds: [...personNouns, ...placeNouns, ...clothingAndAccessoryNouns, ...bodyPartNouns, ...natureNouns],
  },
  [adjectiveId("cool")]: {
    safeSubjectNounIds: [...personNouns, ...placeNouns, ...clothingAndAccessoryNouns],
  },
  [adjectiveId("big")]: {
    safeSubjectNounIds: [
      ...placeNouns,
      ...furnitureNouns,
      ...structureNouns,
      ...transportNouns,
      ...clothingAndAccessoryNouns,
      ...bodyPartNouns,
      ...natureNouns,
    ],
  },
  [adjectiveId("small")]: {
    safeSubjectNounIds: [
      ...placeNouns,
      ...furnitureNouns,
      ...structureNouns,
      ...transportNouns,
      ...clothingAndAccessoryNouns,
      ...bodyPartNouns,
      ...natureNouns,
    ],
  },
};

function pushUnique(map, key, value) {
  const values = map.get(key) ?? [];
  if (!values.includes(value)) values.push(value);
  map.set(key, values);
}

function derivedNounRelations() {
  const safeActionIdsByNoun = new Map();
  const safeAdjectiveIdsByNoun = new Map();

  for (const [rowId, override] of Object.entries(rowCompatibilityOverrides)) {
    for (const nounRowId of override.safeObjectNounIds ?? []) {
      pushUnique(safeActionIdsByNoun, nounRowId, rowId);
    }

    for (const nounRowId of override.safeSubjectNounIds ?? []) {
      pushUnique(safeAdjectiveIdsByNoun, nounRowId, rowId);
    }
  }

  return { safeActionIdsByNoun, safeAdjectiveIdsByNoun };
}

const { safeActionIdsByNoun, safeAdjectiveIdsByNoun } = derivedNounRelations();

function mergeUnique(...lists) {
  return [...new Set(lists.flat().filter(Boolean))];
}

function mergeUniqueOrUndefined(...lists) {
  const values = mergeUnique(...lists);
  return values.length > 0 ? values : undefined;
}

function applyCompatibilityOverrides(item) {
  const override = rowCompatibilityOverrides[item.id] ?? {};
  const conservativeRule = conservativeNounRules[item.id] ?? {};
  const derived =
    item.kind === "noun"
      ? {
          safeActionIds: safeActionIdsByNoun.get(item.id),
          safeAdjectiveIds: safeAdjectiveIdsByNoun.get(item.id),
        }
      : {};

  return omitUndefined({
    ...item,
    ...conservativeRule,
    ...override,
    ...derived,
    safeActionIds: mergeUniqueOrUndefined(
      item.safeActionIds,
      conservativeRule.safeActionIds,
      override.safeActionIds,
      derived.safeActionIds
    ),
    blockedActionIds: mergeUniqueOrUndefined(
      item.blockedActionIds,
      conservativeRule.blockedActionIds,
      override.blockedActionIds
    ),
    safeAdjectiveIds: mergeUniqueOrUndefined(
      item.safeAdjectiveIds,
      conservativeRule.safeAdjectiveIds,
      override.safeAdjectiveIds,
      derived.safeAdjectiveIds
    ),
    blockedAdjectiveIds: mergeUniqueOrUndefined(
      item.blockedAdjectiveIds,
      conservativeRule.blockedAdjectiveIds,
      override.blockedAdjectiveIds
    ),
  });
}

const seedRows = [...coreRows, ...supportNouns, ...actionRows, ...adjectiveRows].map((item) => {
  if (item.kind === "adjective" && item.forms === undefined) {
    const base = item.korean.replace(/하다$/, "");
    return applyCompatibilityOverrides({
      ...item,
      forms: {
        present: `${base}해요`,
        past: `${base}했어요`,
        exclaim: `${base}하네요`,
        right: `${base}하죠?`,
        futureGuess: `${base}하겠어요`,
        connective: `${base}해서`,
        since: `${base}하니까`,
        but: `${base}하지만`,
        ifForm: `${base}하면`,
        background: `${base}한데`,
        becauseYouSee: `${base}하거든요`,
        asYouKnow: `${base}하잖아요`,
        evenIf: `${base}해도`,
        looks: `${base}해 보여요`,
        became: `${base}해졌어요`,
        apparently: `${base}한가 봐요`,
      },
    });
  }

  return applyCompatibilityOverrides(item);
});

function duplicateGroups(rows, keyFn) {
  const groups = new Map();

  for (const rowItem of rows) {
    const key = keyFn(rowItem);
    if (!key) continue;
    const values = groups.get(key) ?? [];
    values.push({ id: rowItem.id, kind: rowItem.kind, korean: rowItem.korean, english: rowItem.english });
    groups.set(key, values);
  }

  return [...groups.entries()]
    .filter(([, values]) => values.length > 1)
    .map(([key, values]) => ({ key, values }));
}

const duplicateIds = duplicateGroups(seedRows, (rowItem) => rowItem.id);
const duplicateKoreanByKind = duplicateGroups(
  seedRows,
  (rowItem) => `${rowItem.kind}:${rowItem.korean}`
);

async function main() {
  if (duplicateIds.length > 0) {
    throw new Error(`Duplicate seed ids found: ${duplicateIds.map((item) => item.key).join(", ")}`);
  }

  if (validateLocal) {
    const report = {
      mode: "validate-local",
      seedCount: seedRows.length,
      duplicateIds,
      duplicateKoreanByKind,
    };
    fs.mkdirSync(path.dirname(REPORT_FILE), { recursive: true });
    fs.writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2));
    console.log(`Local validation complete. Wrote ${REPORT_FILE}.`);
    console.log(`Seed rows: ${seedRows.length}. Duplicate ids: ${duplicateIds.length}. Duplicate Korean/kind groups: ${duplicateKoreanByKind.length}.`);
    return;
  }

  const serviceAccount = JSON.parse(fs.readFileSync(SERVICE_ACCOUNT_FILE, "utf8"));
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });

  const db = admin.firestore();
  const collectionRef = db.collection("users").doc(USER_ID).collection("patternLabWords");
  const snapshot = await collectionRef.get();
  const existingIds = new Set(snapshot.docs.map((docSnap) => docSnap.id));
  const additions = seedRows.filter((seed) => !existingIds.has(seed.id));
  const updates = seedRows.filter((seed) => existingIds.has(seed.id));
  const report = {
    mode: commit ? "commit" : "dry-run",
    userId: USER_ID,
    existingCount: snapshot.size,
    seedCount: seedRows.length,
    additionCount: additions.length,
    updateCount: updates.length,
    duplicateIds,
    duplicateKoreanByKind,
    additions,
    updates,
  };

  fs.mkdirSync(path.dirname(REPORT_FILE), { recursive: true });
  fs.writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2));

  if (!commit) {
    console.log(`Dry run complete. Wrote ${REPORT_FILE}.`);
    console.log(`Would add ${additions.length} Pattern Lab rows.`);
    console.log(`Would update ${updates.length} existing Pattern Lab rows.`);
    return;
  }

  let batch = db.batch();
  let operationCount = 0;
  let committed = 0;

  for (const seed of seedRows) {
    batch.set(collectionRef.doc(seed.id), seed, { merge: true });
    operationCount += 1;

    if (operationCount === 400) {
      await batch.commit();
      committed += operationCount;
      batch = db.batch();
      operationCount = 0;
    }
  }

  if (operationCount > 0) {
    await batch.commit();
    committed += operationCount;
  }

  console.log(`Commit complete. Upserted ${committed} Pattern Lab rows.`);
  console.log(`Report written to ${REPORT_FILE}.`);
}

main().catch((error) => {
  console.error("Pattern Lab verb seed failed:", error);
  process.exit(1);
});
