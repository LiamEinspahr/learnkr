import fs from "node:fs";
import path from "node:path";
import admin from "firebase-admin";

const USER_ID = "Ti8YmHPI2CVHiUs8o6pzWVG5Lfs1";
const SERVICE_ACCOUNT_FILE = "serviceAccountKey.json";
const REPORT_FILE = "scripts/pattern-lab-current-relations-preview.json";

const commit = process.argv.includes("--commit");
const overwrite = process.argv.includes("--overwrite");

const activityTags = ["activity", "chore", "task"];
const placeTags = ["place", "destination", "workplace"];
const mediaTags = ["movie", "music", "book"];
const noPossessTags = [...activityTags, ...placeTags, "path", "weather"];
const noObjectFrames = new Set(["intransitive", "fixed-subject", "weather", "motion"]);

const actionAliases = {
  meet: ["meet", "만나다"],
  invite: ["invite", "초대하다"],
  contact: ["contact", "연락"],
  congratulate: ["congratulate", "축하하다"],
  ask: ["ask", "물어보다"],
  do: ["do", "하다"],
  start: ["start", "시작하다"],
  practice: ["practice", "연습하다"],
  doLaundry: ["do-laundry", "laundry", "빨래"],
  washDishes: ["wash-dishes", "dishes", "설거지"],
  eat: ["eat", "먹다"],
  cook: ["cook", "요리하다"],
  make: ["make", "만들다"],
  buy: ["buy", "사다"],
  prepare: ["prepare", "준비하다"],
  bring: ["bring", "가져오다"],
  take: ["take", "가져가다"],
  giveHonorific: ["give-honorific", "드리다", "주다"],
  drink: ["drink", "마시다"],
  gather: ["gather", "collect", "모으다"],
  write: ["write", "쓰다"],
  organize: ["organize", "정리하다"],
  throwAway: ["throw-away", "버리다"],
  waterPottedPlant: ["water-plant", "water-potted-plant", "화분에 물"],
  answerPhone: ["answer-phone", "전화를 받다"],
  watch: ["watch", "보다"],
  listen: ["listen", "듣다"],
  speak: ["speak", "말하다"],
  ride: ["ride", "타다"],
  getOff: ["get-off", "내리다"],
  transfer: ["transfer", "갈아타다"],
  cross: ["cross", "건너다"],
  pass: ["pass", "지나다"],
  reserve: ["reserve", "예약하다"],
  decide: ["decide", "정하다"],
  sightsee: ["sightsee", "구경하다"],
  travel: ["travel", "여행하다"],
  attend: ["attend", "다니다"],
  fasten: ["fasten", "차다"],
  wrapAround: ["wrap-around", "두르다"],
  wearAccessory: ["wear-accessory", "accessory", "하다"],
  wearHead: ["wear-head", "쓰다"],
  wearBody: ["wear-body", "입다"],
  wearFeet: ["wear-feet", "신다"],
  changeClothes: ["change-clothes", "갈아입다"],
};

const adjectiveAliases = {
  bad: ["bad", "나쁘다"],
  good: ["good", "좋다"],
  dislike: ["dislike", "싫다"],
  busy: ["busy", "바쁘다"],
  tired: ["tired", "피곤하다"],
  late: ["late", "늦다"],
  pretty: ["pretty", "예쁘다"],
  cool: ["cool", "멋있다"],
  handsome: ["handsome", "잘생기다"],
  famous: ["famous", "유명하다"],
  healthy: ["healthy", "건강하다"],
  better: ["better", "낫다", "회복하다"],
  quiet: ["quiet", "조용하다"],
  noisy: ["noisy", "시끄럽다"],
  sweet: ["sweet", "달다"],
  bland: ["bland", "싱겁다"],
  salty: ["salty", "짜다"],
  spicy: ["spicy", "맵다"],
  delicious: ["delicious", "맛있다"],
  big: ["big", "크다", "많다"],
  small: ["small", "작다"],
  convenient: ["convenient", "편리하다"],
  inconvenient: ["inconvenient", "불편하다"],
  simple: ["simple", "단순하다"],
  complicated: ["complicated", "복잡하다"],
  near: ["near", "가깝다"],
  far: ["far", "멀다"],
};

function omitUndefined(value) {
  if (Array.isArray(value)) return value.map(omitUndefined);

  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, entry]) => entry !== undefined)
        .map(([key, entry]) => [key, omitUndefined(entry)])
    );
  }

  return value;
}

function normalize(value) {
  return String(value ?? "").toLowerCase();
}

function uniqueValues(...lists) {
  return [...new Set(lists.flat().filter(Boolean))];
}

function tagsOf(word) {
  return Array.isArray(word.tags) ? word.tags : [];
}

function hasTag(tags, values) {
  return tags.some((tag) => values.includes(tag));
}

function isAsciiSlug(value) {
  return /^[a-z0-9-]+$/.test(value);
}

function idMatchesAlias(id, alias) {
  return id === alias || id.endsWith(`-${alias}`);
}

function textMatchesAlias(text, alias) {
  if (!text) return false;
  if (text === alias) return true;
  if (isAsciiSlug(alias)) {
    const phrase = alias.replaceAll("-", " ");
    if (phrase.length <= 4) return false;
    return new RegExp(`(^|[^a-z0-9])${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z0-9])`).test(text);
  }
  if (alias.length <= 2) return false;
  return text.includes(alias);
}

function hasAnyAlias(word, aliases) {
  const id = normalize(word.id);
  const textFields = [
    word.korean,
    word.english,
    word.objectParticleForm,
    word.subjectParticleForm,
    word.topicParticleForm,
  ].map(normalize);

  return aliases.some((rawAlias) => {
    const alias = normalize(rawAlias);
    if (!alias) return false;
    if (isAsciiSlug(alias) && idMatchesAlias(id, alias)) return true;
    return textFields.some((text) => textMatchesAlias(text, alias));
  });
}

function idsFor(words, aliases) {
  return words.filter((word) => hasAnyAlias(word, aliases)).map((word) => word.id);
}

function inferActionFrame(word) {
  const tags = tagsOf(word);
  if (word.actionFrame) return word.actionFrame;
  if (word.fixedSubjectKorean) return "fixed-subject";
  if (tags.includes("weather")) return "weather";
  if (word.noObject) return "intransitive";
  if (!Array.isArray(word.objectTags) || word.objectTags.length === 0) return "intransitive";
  return "transitive";
}

function buildContext(words) {
  const actions = words.filter((word) => word.kind === "action");
  const adjectives = words.filter((word) => word.kind === "adjective");

  return {
    actions: Object.fromEntries(
      Object.entries(actionAliases).map(([key, aliases]) => [key, idsFor(actions, aliases)])
    ),
    adjectives: Object.fromEntries(
      Object.entries(adjectiveAliases).map(([key, aliases]) => [key, idsFor(adjectives, aliases)])
    ),
    objectActionIds: actions
      .filter((word) => !noObjectFrames.has(inferActionFrame(word)))
      .map((word) => word.id),
  };
}

function inferNounType(tags) {
  if (tags.includes("person")) return "person";
  if (tags.includes("food")) return "food";
  if (tags.includes("drink")) return "drink";
  if (tags.includes("transportation")) return "transportation";
  if (hasTag(tags, mediaTags)) return "media";
  if (tags.includes("language")) return "language";
  if (hasTag(tags, activityTags)) return "activity";
  if (tags.includes("time") || tags.includes("duration") || tags.includes("season") || tags.includes("day")) return "time";
  if (tags.includes("money")) return "money";
  if (tags.includes("health")) return "health";
  if (tags.includes("weather")) return "weather";
  if (hasTag(tags, placeTags)) return "place";
  if (tags.includes("abstract")) return "abstract";
  return "thing";
}

function inferComparableGroup(tags, nounType) {
  if (hasTag(tags, activityTags)) return "activity";
  if (tags.includes("food") || tags.includes("drink")) return "consumable";
  if (hasTag(tags, mediaTags) || tags.includes("language")) return "media";
  if (tags.includes("time") || tags.includes("duration") || tags.includes("season") || tags.includes("day")) return "time";
  if (tags.includes("transportation")) return "transportation";
  if (tags.includes("body")) return "body";
  if (hasTag(tags, ["clothing", "accessory", "headwear", "eyewear", "footwear"])) return "clothing";
  if (tags.includes("furniture")) return "furniture";
  if (tags.includes("structure")) return "structure";
  if (tags.includes("room")) return "room";
  if (hasTag(tags, ["nature", "weather", "plant"])) return "nature";
  if (tags.includes("church")) return "church";
  if (hasTag(tags, ["school", "office", "electronics"])) return "school-office";
  if (tags.includes("kitchen")) return "kitchen";
  if (tags.includes("travel")) return "travel";
  return nounType;
}

function inferCanPossess(tags) {
  return !hasTag(tags, noPossessTags);
}

function inferNoObject(word, actionFrame) {
  if (typeof word.noObject === "boolean") return word.noObject;
  return noObjectFrames.has(actionFrame);
}

function inferObjectTags(word) {
  if (Array.isArray(word.objectTags) && word.objectTags.length > 0) return word.objectTags;
  const tags = tagsOf(word);
  if (word.kind !== "action") return undefined;
  if (word.noObject || word.fixedSubjectKorean || tags.includes("weather")) return [];
  return ["thing"];
}

function inferSubjectTags(word) {
  if (Array.isArray(word.subjectTags) && word.subjectTags.length > 0) return word.subjectTags;
  if (word.kind !== "adjective") return undefined;
  const tags = tagsOf(word).filter((tag) => tag !== "adjective");
  return tags.length > 0 ? tags : ["thing"];
}

function inferExtraKind(word) {
  const tags = tagsOf(word);
  const label = normalize(`${word.id} ${word.korean} ${word.english}`);

  if (
    label.includes("at least") ||
    label.includes("at most") ||
    label.includes("enough") ||
    label.includes("sufficient") ||
    label.includes("quantifier")
  ) {
    return "quantifier";
  }

  if (tags.includes("time")) return "time";
  if (tags.includes("frequency")) return "frequency";
  if (tags.includes("degree")) return "degree";
  if (tags.includes("quantifier")) return "quantifier";
  if (tags.includes("pronoun")) return "pronoun";
  if (tags.includes("direction")) return "direction";
  return undefined;
}

function shouldSet(word, key) {
  if (overwrite) return true;
  return word[key] === undefined || word[key] === null || word[key] === "";
}

function setScalar(patch, word, key, value) {
  if (value === undefined) return;
  if (shouldSet(word, key)) patch[key] = value;
}

function setArray(patch, word, key, values) {
  const nextValues = uniqueValues(values);

  if (overwrite) {
    patch[key] = nextValues;
    return;
  }

  if (nextValues.length === 0) return;
  const currentValues = Array.isArray(word[key]) ? word[key] : [];
  const mergedValues = uniqueValues(currentValues, nextValues);
  if (mergedValues.length !== currentValues.length) patch[key] = mergedValues;
}

function relationForNoun(word, context) {
  const tags = tagsOf(word);
  const safeActions = [];
  const blockedActions = [];
  const safeAdjectives = [];
  const blockedAdjectives = [];
  const addActions = (...keys) => keys.forEach((key) => safeActions.push(...(context.actions[key] ?? [])));
  const blockActions = (...keys) => keys.forEach((key) => blockedActions.push(...(context.actions[key] ?? [])));
  const addAdjectives = (...keys) => keys.forEach((key) => safeAdjectives.push(...(context.adjectives[key] ?? [])));
  const blockAdjectives = (...keys) => keys.forEach((key) => blockedAdjectives.push(...(context.adjectives[key] ?? [])));
  const hasAlias = (...aliases) => hasAnyAlias(word, aliases);

  const thingAdjectives = ["bad", "good", "dislike", "big", "small", "convenient", "inconvenient", "simple"];
  const placeAdjectives = ["bad", "good", "pretty", "cool", "big", "small", "convenient", "inconvenient", "famous", "quiet", "noisy", "complicated", "near", "far"];
  const personAdjectives = ["bad", "good", "dislike", "busy", "tired", "late", "pretty", "cool", "handsome", "famous", "healthy", "better", "quiet", "noisy"];
  const foodAdjectives = ["bad", "good", "dislike", "sweet", "bland", "salty", "spicy", "delicious"];
  const activityAdjectives = ["bad", "good", "dislike", "complicated", "simple"];
  const transportAdjectives = ["bad", "good", "big", "small", "convenient", "inconvenient"];
  const clothingAdjectives = ["bad", "good", "pretty", "cool", "big", "small", "convenient", "inconvenient"];
  const bodyAdjectives = ["bad", "good", "pretty", "big", "small", "healthy", "better"];

  if (tags.includes("person") || tags.includes("people")) {
    addActions("meet", "invite", "contact", "congratulate", "ask");
    addAdjectives(...personAdjectives);
  }

  if (hasTag(tags, activityTags)) {
    addActions("do", "start");
    addAdjectives(...activityAdjectives);
    blockAdjectives("sweet", "bland", "salty", "spicy", "delicious");
  }

  if (tags.includes("food") && !hasAlias("cooking", "요리")) {
    addActions("eat", "cook", "make", "buy", "prepare", "bring", "take", "giveHonorific");
    addAdjectives(...foodAdjectives);
  }

  if (tags.includes("drink")) {
    addActions("drink", "buy", "bring", "take");
    addAdjectives("bad", "good", "dislike", "sweet", "delicious");
  }

  if (tags.includes("buyable")) {
    addActions("buy");
    addAdjectives(...thingAdjectives);
  }

  if (hasTag(tags, ["travel", "school", "office", "church", "kitchen"]) && !hasTag(tags, ["furniture", "structure", "room"])) {
    addActions("bring", "take");
  }

  if (hasTag(tags, ["furniture", "structure", "outdoor", "school", "office", "kitchen", "church"])) {
    addAdjectives(...thingAdjectives);
  }

  if (tags.includes("furniture")) addAdjectives("bad", "good", "big", "small", "convenient", "inconvenient");
  if (tags.includes("structure")) addAdjectives("bad", "good", "big", "small");
  if (tags.includes("room")) addAdjectives(...placeAdjectives);
  if (hasTag(tags, ["nature", "plant", "weather"])) addAdjectives("bad", "good", "pretty", "big", "small");

  if (tags.includes("clothing")) {
    addActions("wearBody", "buy", "bring", "take");
    addAdjectives(...clothingAdjectives);
  }

  if (tags.includes("accessory")) {
    addActions("wearAccessory", "fasten", "buy", "bring", "take");
    addAdjectives(...clothingAdjectives);
  }

  if (tags.includes("headwear") || tags.includes("eyewear")) {
    addActions("wearHead", "buy", "bring", "take");
    addAdjectives(...clothingAdjectives);
  }

  if (tags.includes("footwear")) {
    addActions("wearFeet", "buy", "bring", "take");
    addAdjectives(...clothingAdjectives);
  }

  if (tags.includes("body")) {
    blockedActions.push(...context.objectActionIds);
    addAdjectives(...bodyAdjectives);
  }

  if (tags.includes("transportation")) {
    addActions("ride", "transfer");
    addAdjectives(...transportAdjectives);
  }

  if (hasAlias("bus-from")) {
    safeActions.length = 0;
    addActions("getOff");
    addAdjectives(...transportAdjectives);
  }

  if (tags.includes("path")) {
    addActions("cross", "pass");
    addAdjectives("bad", "good", "big", "small");
  }

  if (hasTag(tags, placeTags)) addAdjectives(...placeAdjectives);
  if (tags.includes("destination") && !tags.includes("room")) addActions("travel", "sightsee");
  if (hasAlias("place", "장소")) addActions("reserve", "decide", "sightsee");
  if (hasAlias("school", "office", "church", "학교", "회사", "교회")) addActions("attend");
  if (hasAlias("korea", "한국")) addActions("travel", "sightsee");
  if (hasAlias("cafe", "카페")) addActions("reserve", "sightsee");

  if (tags.includes("time") || tags.includes("duration") || tags.includes("season") || tags.includes("day")) {
    addAdjectives("good", "bad", "late");
    if (hasAlias("time", "시간")) {
      addActions("decide");
    } else {
      blockedActions.push(...context.objectActionIds);
    }
  }

  if (tags.includes("money")) {
    addActions("gather");
    addAdjectives("big");
  }

  if (hasAlias("practice", "연습")) addActions("practice");
  if (hasAlias("laundry", "빨래")) addActions("doLaundry");
  if (hasAlias("dishes", "설거지")) addActions("washDishes");
  if (hasAlias("movie", "영화")) addActions("watch");
  if (hasAlias("music", "음악")) addActions("listen");
  if (tags.includes("language")) addActions("speak", "listen", "practice");
  if (hasAlias("question", "질문")) addActions("ask", "write");
  if (hasAlias("letter", "편지")) addActions("write", "bring", "take", "giveHonorific");
  if (hasAlias("meeting", "모임")) addActions("prepare", "decide");
  if (hasAlias("reservation", "예약")) blockActions("reserve");
  if (hasAlias("offering", "헌금")) addActions("gather");
  if (hasAlias("prayer", "기도")) addActions("do");
  if (hasAlias("trash", "쓰레기")) addActions("throwAway", "organize");
  if (hasAlias("plant", "flower", "tree", "화분", "꽃", "나무")) addActions("waterPottedPlant");
  if (hasAlias("phone", "전화")) addActions("answerPhone");
  if (hasAlias("contact", "연락")) addActions("contact");
  if (hasAlias("clothes", "옷")) addActions("changeClothes", "organize");
  if (hasAlias("scarf", "목도리")) addActions("wrapAround");
  if (hasAlias("cooking", "요리") && hasTag(tags, activityTags)) {
    safeActions.length = 0;
    safeAdjectives.length = 0;
    addActions("do", "start", "practice");
    addAdjectives(...activityAdjectives);
    blockActions("eat", "drink", "buy", "make", "cook", "giveHonorific");
    blockAdjectives("sweet", "bland", "salty", "spicy", "delicious");
  }
  if (!hasAlias("plant", "flower", "tree", "water", "화분", "꽃", "나무", "물")) {
    const waterPlantIds = new Set(context.actions.waterPottedPlant ?? []);
    for (let index = safeActions.length - 1; index >= 0; index -= 1) {
      if (waterPlantIds.has(safeActions[index]) || safeActions[index].includes("water-plant")) {
        safeActions.splice(index, 1);
      }
    }
  }

  return {
    safeActionIds: uniqueValues(safeActions),
    blockedActionIds: uniqueValues(blockedActions),
    safeAdjectiveIds: uniqueValues(safeAdjectives),
    blockedAdjectiveIds: uniqueValues(blockedAdjectives),
  };
}

function buildBasePatch(word, context) {
  const patch = {};
  const tags = tagsOf(word);

  if (word.kind === "noun") {
    const nounType = shouldSet(word, "nounType") ? inferNounType(tags) : word.nounType;
    const relation = relationForNoun(word, context);

    setScalar(patch, word, "nounType", nounType);
    setScalar(patch, word, "comparableGroup", inferComparableGroup(tags, nounType));
    setScalar(patch, word, "canPossess", inferCanPossess(tags));
    setArray(patch, word, "safeActionIds", relation.safeActionIds);
    setArray(patch, word, "blockedActionIds", relation.blockedActionIds);
    setArray(patch, word, "safeAdjectiveIds", relation.safeAdjectiveIds);
    setArray(patch, word, "blockedAdjectiveIds", relation.blockedAdjectiveIds);
  }

  if (word.kind === "action") {
    const actionFrame = inferActionFrame(word);
    setScalar(patch, word, "actionFrame", actionFrame);
    setScalar(patch, word, "noObject", inferNoObject(word, actionFrame));
    setScalar(patch, word, "objectTags", inferObjectTags(word));
  }

  if (word.kind === "adjective") {
    setScalar(patch, word, "subjectTags", inferSubjectTags(word));
  }

  if (word.kind === "extra") {
    setScalar(patch, word, "extraKind", inferExtraKind(word));
  }

  return patch;
}

function collectInverseRelations(words, patches) {
  const inverse = {
    safeObjectNounIdsByAction: new Map(),
    blockedObjectNounIdsByAction: new Map(),
    safeSubjectNounIdsByAdjective: new Map(),
    blockedSubjectNounIdsByAdjective: new Map(),
  };

  for (const word of words) {
    if (word.kind !== "noun") continue;

    const patch = patches.get(word.id) ?? {};
    const relation = {
      safeActionIds: patch.safeActionIds ?? word.safeActionIds,
      blockedActionIds: patch.blockedActionIds ?? word.blockedActionIds,
      safeAdjectiveIds: patch.safeAdjectiveIds ?? word.safeAdjectiveIds,
      blockedAdjectiveIds: patch.blockedAdjectiveIds ?? word.blockedAdjectiveIds,
    };

    for (const id of relation.safeActionIds ?? []) {
      inverse.safeObjectNounIdsByAction.set(id, uniqueValues(inverse.safeObjectNounIdsByAction.get(id), word.id));
    }
    for (const id of relation.blockedActionIds ?? []) {
      inverse.blockedObjectNounIdsByAction.set(id, uniqueValues(inverse.blockedObjectNounIdsByAction.get(id), word.id));
    }
    for (const id of relation.safeAdjectiveIds ?? []) {
      inverse.safeSubjectNounIdsByAdjective.set(id, uniqueValues(inverse.safeSubjectNounIdsByAdjective.get(id), word.id));
    }
    for (const id of relation.blockedAdjectiveIds ?? []) {
      inverse.blockedSubjectNounIdsByAdjective.set(id, uniqueValues(inverse.blockedSubjectNounIdsByAdjective.get(id), word.id));
    }
  }

  return inverse;
}

function sameValue(left, right) {
  if (Array.isArray(left) || Array.isArray(right)) {
    return JSON.stringify(left ?? []) === JSON.stringify(right ?? []);
  }
  return left === right;
}

function changedOnly(word, patch) {
  return Object.fromEntries(
    Object.entries(patch).filter(([key, value]) => !sameValue(word[key], value))
  );
}

async function main() {
  const serviceAccount = JSON.parse(fs.readFileSync(SERVICE_ACCOUNT_FILE, "utf8"));
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });

  const db = admin.firestore();
  const collectionRef = db.collection("users").doc(USER_ID).collection("patternLabWords");
  const snapshot = await collectionRef.get();
  const words = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
  const context = buildContext(words);
  const patches = new Map();

  for (const word of words) {
    const patch = buildBasePatch(word, context);
    if (Object.keys(patch).length > 0) patches.set(word.id, patch);
  }

  const inverse = collectInverseRelations(words, patches);

  for (const word of words) {
    const patch = patches.get(word.id) ?? {};

    if (word.kind === "action") {
      setArray(patch, word, "safeObjectNounIds", inverse.safeObjectNounIdsByAction.get(word.id) ?? []);
      setArray(patch, word, "blockedObjectNounIds", inverse.blockedObjectNounIdsByAction.get(word.id) ?? []);
    }

    if (word.kind === "adjective") {
      setArray(patch, word, "safeSubjectNounIds", inverse.safeSubjectNounIdsByAdjective.get(word.id) ?? []);
      setArray(patch, word, "blockedSubjectNounIds", inverse.blockedSubjectNounIdsByAdjective.get(word.id) ?? []);
    }

    const changedPatch = changedOnly(word, patch);
    if (Object.keys(changedPatch).length > 0) {
      patches.set(word.id, omitUndefined({ ...changedPatch, lastModified: new Date() }));
    } else {
      patches.delete(word.id);
    }
  }

  const updates = words
    .filter((word) => patches.has(word.id))
    .map((word) => ({
      id: word.id,
      korean: word.korean,
      english: word.english,
      kind: word.kind,
      patch: patches.get(word.id),
    }));

  const report = {
    mode: commit ? "commit" : "dry-run",
    overwrite,
    userId: USER_ID,
    scannedCount: snapshot.size,
    updateCount: updates.length,
    updates,
  };

  fs.mkdirSync(path.dirname(REPORT_FILE), { recursive: true });
  fs.writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2));

  if (!commit) {
    console.log(`Dry run complete. Wrote ${REPORT_FILE}.`);
    console.log(`Would update ${updates.length} Pattern Lab rows.`);
    return;
  }

  let batch = db.batch();
  let operationCount = 0;
  let committed = 0;

  for (const update of updates) {
    batch.set(collectionRef.doc(update.id), update.patch, { merge: true });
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

  console.log(`Commit complete. Backfilled ${committed} Pattern Lab rows.`);
  console.log(`Report written to ${REPORT_FILE}.`);
}

main().catch((error) => {
  console.error("Pattern Lab current relation backfill failed:", error);
  process.exit(1);
});
