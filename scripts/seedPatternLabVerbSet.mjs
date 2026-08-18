import fs from "node:fs";
import path from "node:path";
import admin from "firebase-admin";

const USER_ID = "Ti8YmHPI2CVHiUs8o6pzWVG5Lfs1";
const SERVICE_ACCOUNT_FILE = "serviceAccountKey.json";
const REPORT_FILE = "scripts/pattern-lab-verb-seed-preview.json";

const commit = process.argv.includes("--commit");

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

const supportNouns = [
  noun("work", "일", "work", ["activity", "task"], { objectParticleForm: "일을" }),
  noun("exercise", "운동", "exercise", ["activity", "health"], { objectParticleForm: "운동을" }),
  noun("practice", "연습", "practice", ["activity", "study"], { objectParticleForm: "연습을" }),
  noun("cooking", "요리", "cooking", ["activity"], { objectParticleForm: "요리를" }),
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
  noun("bus-from", "버스", "the bus", ["transportation"], { objectParticleForm: "버스에서" }),
  noun("subway", "지하철", "the subway", ["transportation"], { objectParticleForm: "지하철을" }),
  noun("road", "길", "the road", ["path", "place"], { objectParticleForm: "길을" }),
  noun("street", "길", "the street", ["path", "place"], { objectParticleForm: "길을" }),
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
  }, { noObject: true, blockedPatterns: PURE_MOTION_BLOCKED }),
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
  }, { noObject: true, blockedPatterns: PURE_MOTION_BLOCKED }),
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
  }, { objectTags: ["destination", "workplace"], blockedPatterns: [17, 22] }),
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
  }, { noObject: true, blockedPatterns: [17] }),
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
  }, { objectTags: ["transportation"] }),
  action("get-off", "내리다", "get off", "got off", "getting off", {
    present: "내려요", past: "내렸어요", politeStem: "내려", stem: "내리", lForm: "내릴",
    pastModifier: "내린", presentModifier: "내리는", ifForm: "내리면", command: "내리세요",
  }, { objectTags: ["transportation"] }),
  action("transfer", "갈아타다", "transfer to", "transferred to", "transferring to", {
    present: "갈아타요", past: "갈아탔어요", politeStem: "갈아타", stem: "갈아타", lForm: "갈아탈",
    pastModifier: "갈아탄", presentModifier: "갈아타는", ifForm: "갈아타면", command: "갈아타세요",
  }, { objectTags: ["transportation"], blockedPatterns: [17, 22] }),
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
  }, { noObject: true, blockedPatterns: PURE_MOTION_BLOCKED }),
  action("come-in", "들어오다", "come in", "came in", "coming in", {
    present: "들어와요", past: "들어왔어요", politeStem: "들어와", stem: "들어오", lForm: "들어올",
    pastModifier: "들어온", presentModifier: "들어오는", ifForm: "들어오면", command: "들어오세요",
  }, { noObject: true, blockedPatterns: PURE_MOTION_BLOCKED }),
  action("go-up", "올라가다", "go up", "went up", "going up", {
    present: "올라가요", past: "올라갔어요", politeStem: "올라가", stem: "올라가", lForm: "올라갈",
    pastModifier: "올라간", presentModifier: "올라가는", ifForm: "올라가면", command: "올라가세요",
  }, { noObject: true, blockedPatterns: PURE_MOTION_BLOCKED }),
  action("go-down", "내려가다", "go down", "went down", "going down", {
    present: "내려가요", past: "내려갔어요", politeStem: "내려가", stem: "내려가", lForm: "내려갈",
    pastModifier: "내려간", presentModifier: "내려가는", ifForm: "내려가면", command: "내려가세요",
  }, { noObject: true, blockedPatterns: PURE_MOTION_BLOCKED }),
  action("go-out", "나가다", "go out", "went out", "going out", {
    present: "나가요", past: "나갔어요", politeStem: "나가", stem: "나가", lForm: "나갈",
    pastModifier: "나간", presentModifier: "나가는", ifForm: "나가면", command: "나가세요",
  }, { noObject: true, blockedPatterns: PURE_MOTION_BLOCKED }),
  action("cross", "건너다", "cross", "crossed", "crossing", {
    present: "건너요", past: "건넜어요", politeStem: "건너", stem: "건너", lForm: "건널",
    pastModifier: "건넌", presentModifier: "건너는", ifForm: "건너면", command: "건너세요",
  }, { objectTags: ["path"] }),
  action("pass", "지나다", "pass", "passed", "passing", {
    present: "지나요", past: "지났어요", politeStem: "지나", stem: "지나", lForm: "지날",
    pastModifier: "지난", presentModifier: "지나는", ifForm: "지나면", command: "지나세요",
  }, { objectTags: ["path", "place"] }),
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
const placeNouns = [
  nounId("place"),
  nounId("school-destination"),
  nounId("home-destination"),
  nounId("office-place"),
  nounId("korea-place"),
  nounId("cafe-place"),
];
const personNouns = [nounId("friend"), nounId("teacher")];
const tasteAdjectives = [
  adjectiveId("sweet"),
  adjectiveId("bland"),
  adjectiveId("salty"),
  adjectiveId("spicy"),
  adjectiveId("delicious"),
];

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
    safeObjectNounIds: activityNouns,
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
    safeObjectNounIds: [...requestItemNouns, nounId("movie"), nounId("clothes")],
  },
  [actionId("start")]: {
    safeObjectNounIds: [nounId("work"), nounId("exercise"), nounId("practice"), nounId("cooking")],
  },
  [actionId("give-honorific")]: {
    safeObjectNounIds: requestItemNouns,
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
    safeObjectNounIds: requestItemNouns,
  },
  [actionId("take")]: {
    safeObjectNounIds: requestItemNouns,
  },
  [actionId("ride")]: {
    safeObjectNounIds: transportNouns,
  },
  [actionId("get-off")]: {
    safeObjectNounIds: transportNouns,
  },
  [actionId("transfer")]: {
    safeObjectNounIds: transportNouns,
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
    safeObjectNounIds: [nounId("fee"), nounId("money")],
  },
  [actionId("congratulate")]: {
    safeObjectNounIds: [...personNouns, nounId("meeting")],
  },
  [actionId("organize")]: {
    safeObjectNounIds: [nounId("item"), nounId("clothes"), nounId("trash")],
  },
  [actionId("water-plant")]: {
    safeObjectNounIds: [nounId("water")],
  },
  [actionId("throw-away")]: {
    safeObjectNounIds: [nounId("trash"), nounId("item")],
  },
  [actionId("change-clothes")]: {
    safeObjectNounIds: [nounId("clothes")],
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
  [adjectiveId("healthy")]: {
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
    safeSubjectNounIds: [...placeNouns, nounId("bus"), nounId("subway"), nounId("item")],
  },
  [adjectiveId("inconvenient")]: {
    safeSubjectNounIds: [...placeNouns, nounId("bus"), nounId("subway"), nounId("item")],
  },
};

function applyCompatibilityOverrides(item) {
  return omitUndefined({
    ...item,
    ...(rowCompatibilityOverrides[item.id] ?? {}),
  });
}

const seedRows = [...supportNouns, ...actionRows, ...adjectiveRows].map((item) => {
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

async function main() {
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

  console.log(`Commit complete. Upserted ${committed} Pattern Lab verb/support rows.`);
  console.log(`Report written to ${REPORT_FILE}.`);
}

main().catch((error) => {
  console.error("Pattern Lab verb seed failed:", error);
  process.exit(1);
});
