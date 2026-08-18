import fs from "node:fs";
import path from "node:path";
import admin from "firebase-admin";

const USER_ID = "Ti8YmHPI2CVHiUs8o6pzWVG5Lfs1";
const SERVICE_ACCOUNT_FILE = "serviceAccountKey.json";
const REPORT_FILE = "scripts/pattern-lab-seed-preview.json";

const commit = process.argv.includes("--commit");

function row(id, data) {
  return {
    id,
    enabled: true,
    source: "seed",
    createdAt: new Date(),
    lastModified: new Date(),
    ...data,
  };
}

const seedRows = [
  row("subject-jeoneun", {
    kind: "subject",
    korean: "저는",
    english: "I",
    tags: ["person", "polite"],
  }),
  row("subject-urineun", {
    kind: "subject",
    korean: "우리는",
    english: "we",
    tags: ["people"],
  }),

  row("noun-coffee", {
    kind: "noun",
    korean: "커피",
    english: "coffee",
    tags: ["drink", "thing", "buyable"],
    naturalAsRequestItem: true,
  }),
  row("noun-water", {
    kind: "noun",
    korean: "물",
    english: "water",
    tags: ["drink", "thing", "buyable"],
    naturalAsRequestItem: true,
  }),
  row("noun-book", {
    kind: "noun",
    korean: "책",
    english: "a book",
    tags: ["book", "thing", "buyable"],
    naturalAsRequestItem: true,
  }),
  row("noun-movie", {
    kind: "noun",
    korean: "영화",
    english: "a movie",
    tags: ["movie", "thing", "buyable"],
  }),
  row("noun-korean-food", {
    kind: "noun",
    korean: "한국 음식",
    english: "Korean food",
    tags: ["food", "thing", "buyable"],
    naturalAsRequestItem: true,
  }),
  row("noun-homework", {
    kind: "noun",
    korean: "숙제",
    english: "homework",
    tags: ["study"],
  }),
  row("noun-korean-language", {
    kind: "noun",
    korean: "한국어",
    english: "Korean",
    tags: ["study", "language"],
  }),
  row("noun-time", {
    kind: "noun",
    korean: "시간",
    english: "time",
    tags: ["abstract", "time"],
  }),
  row("noun-money", {
    kind: "noun",
    korean: "돈",
    english: "money",
    tags: ["abstract", "thing"],
  }),
  row("noun-umbrella", {
    kind: "noun",
    korean: "우산",
    english: "an umbrella",
    tags: ["thing", "buyable"],
    naturalAsRequestItem: true,
  }),
  row("noun-music", {
    kind: "noun",
    korean: "음악",
    english: "music",
    tags: ["music", "thing"],
  }),
  row("noun-student", {
    kind: "noun",
    korean: "학생",
    english: "a student",
    tags: ["person"],
    identityNoun: true,
  }),
  row("noun-friend", {
    kind: "noun",
    korean: "친구",
    english: "a friend",
    tags: ["person"],
    identityNoun: true,
  }),
  row("noun-teacher", {
    kind: "noun",
    korean: "선생님",
    english: "a teacher",
    tags: ["person"],
    identityNoun: true,
  }),

  row("action-drink", {
    kind: "action",
    korean: "마시다",
    english: "drink",
    englishPast: "drank",
    englishGerund: "drinking",
    tags: ["verb"],
    objectTags: ["drink"],
    forms: {
      present: "마셔요",
      past: "마셨어요",
      politeStem: "마셔",
      stem: "마시",
      lForm: "마실",
      pastModifier: "마신",
      presentModifier: "마시는",
      ifForm: "마시면",
      command: "마시세요",
    },
  }),
  row("action-eat", {
    kind: "action",
    korean: "먹다",
    english: "eat",
    englishPast: "ate",
    englishGerund: "eating",
    tags: ["verb"],
    objectTags: ["food"],
    forms: {
      present: "먹어요",
      past: "먹었어요",
      politeStem: "먹어",
      stem: "먹",
      lForm: "먹을",
      pastModifier: "먹은",
      presentModifier: "먹는",
      ifForm: "먹으면",
      command: "먹으세요",
    },
  }),
  row("action-read", {
    kind: "action",
    korean: "읽다",
    english: "read",
    englishPast: "read",
    englishGerund: "reading",
    tags: ["verb"],
    objectTags: ["book"],
    forms: {
      present: "읽어요",
      past: "읽었어요",
      politeStem: "읽어",
      stem: "읽",
      lForm: "읽을",
      pastModifier: "읽은",
      presentModifier: "읽는",
      ifForm: "읽으면",
      command: "읽으세요",
    },
  }),
  row("action-watch", {
    kind: "action",
    korean: "보다",
    english: "watch",
    englishPast: "watched",
    englishGerund: "watching",
    tags: ["verb"],
    objectTags: ["movie"],
    forms: {
      present: "봐요",
      past: "봤어요",
      politeStem: "봐",
      stem: "보",
      lForm: "볼",
      pastModifier: "본",
      presentModifier: "보는",
      ifForm: "보면",
      command: "보세요",
    },
  }),
  row("action-buy", {
    kind: "action",
    korean: "사다",
    english: "buy",
    englishPast: "bought",
    englishGerund: "buying",
    tags: ["verb"],
    objectTags: ["buyable", "drink", "food"],
    forms: {
      present: "사요",
      past: "샀어요",
      politeStem: "사",
      stem: "사",
      lForm: "살",
      pastModifier: "산",
      presentModifier: "사는",
      ifForm: "사면",
      command: "사세요",
    },
  }),
  row("action-study", {
    kind: "action",
    korean: "공부하다",
    english: "study",
    englishPast: "studied",
    englishGerund: "studying",
    tags: ["verb"],
    objectTags: ["language"],
    forms: {
      present: "공부해요",
      past: "공부했어요",
      politeStem: "공부해",
      stem: "공부하",
      lForm: "공부할",
      pastModifier: "공부한",
      presentModifier: "공부하는",
      ifForm: "공부하면",
      command: "공부하세요",
    },
  }),

  row("adj-delicious", {
    kind: "adjective",
    korean: "맛있다",
    english: "delicious",
    tags: ["adjective"],
    subjectTags: ["food", "drink"],
    forms: {
      present: "맛있어요",
      past: "맛있었어요",
      exclaim: "맛있네요",
      right: "맛있죠?",
      futureGuess: "맛있겠어요",
      connective: "맛있어서",
      since: "맛있으니까",
      but: "맛있지만",
      ifForm: "맛있으면",
      background: "맛있는데",
      becauseYouSee: "맛있거든요",
      asYouKnow: "맛있잖아요",
      evenIf: "맛있어도",
      looks: "맛있어 보여요",
      became: "맛있어졌어요",
      apparently: "맛있나 봐요",
    },
  }),
  row("adj-difficult", {
    kind: "adjective",
    korean: "어렵다",
    english: "difficult",
    tags: ["adjective"],
    subjectTags: ["study", "language"],
    forms: {
      present: "어려워요",
      past: "어려웠어요",
      exclaim: "어렵네요",
      right: "어렵죠?",
      futureGuess: "어렵겠어요",
      connective: "어려워서",
      since: "어려우니까",
      but: "어렵지만",
      ifForm: "어려우면",
      background: "어려운데",
      becauseYouSee: "어렵거든요",
      asYouKnow: "어렵잖아요",
      evenIf: "어려워도",
      looks: "어려워 보여요",
      became: "어려워졌어요",
      apparently: "어렵나 봐요",
    },
  }),
  row("adj-not-enough", {
    kind: "adjective",
    korean: "부족하다",
    english: "not enough",
    tags: ["adjective"],
    subjectTags: ["abstract", "time"],
    forms: {
      present: "부족해요",
      past: "부족했어요",
      exclaim: "부족하네요",
      right: "부족하죠?",
      futureGuess: "부족하겠어요",
      connective: "부족해서",
      since: "부족하니까",
      but: "부족하지만",
      ifForm: "부족하면",
      background: "부족한데",
      becauseYouSee: "부족하거든요",
      asYouKnow: "부족하잖아요",
      evenIf: "부족해도",
      looks: "부족해 보여요",
      became: "부족해졌어요",
      apparently: "부족한가 봐요",
    },
  }),

  row("extra-today", { kind: "extra", extraKind: "time", korean: "오늘", english: "today", tags: ["time"], tenseTags: ["present", "future"] }),
  row("extra-these-days", { kind: "extra", extraKind: "time", korean: "요즘", english: "these days", tags: ["time"], tenseTags: ["present"] }),
  row("extra-now", { kind: "extra", extraKind: "time", korean: "지금", english: "right now", tags: ["time"], tenseTags: ["present"] }),
  row("extra-yesterday", { kind: "extra", extraKind: "time", korean: "어제", english: "yesterday", tags: ["time"], tenseTags: ["past"] }),
  row("extra-already", { kind: "extra", extraKind: "time", korean: "이미", english: "already", tags: ["time"], tenseTags: ["past"] }),
  row("extra-tomorrow", { kind: "extra", extraKind: "time", korean: "내일", english: "tomorrow", tags: ["time"], tenseTags: ["future"] }),
  row("extra-soon", { kind: "extra", extraKind: "time", korean: "곧", english: "soon", tags: ["time"], tenseTags: ["future"] }),
  row("extra-often", { kind: "extra", extraKind: "frequency", korean: "자주", english: "often", tags: ["frequency"] }),
  row("extra-sometimes", { kind: "extra", extraKind: "frequency", korean: "가끔", english: "sometimes", tags: ["frequency"] }),
  row("extra-always", { kind: "extra", extraKind: "frequency", korean: "항상", english: "always", tags: ["frequency"] }),
  row("extra-really", { kind: "extra", extraKind: "degree", korean: "정말", english: "really", tags: ["degree"] }),
  row("extra-very", { kind: "extra", extraKind: "degree", korean: "너무", english: "very", tags: ["degree"] }),
  row("extra-a-little", { kind: "extra", extraKind: "degree", korean: "조금", english: "a little", tags: ["degree", "quantifier", "drink", "abstract"] }),

  row("place-cafe", { kind: "place", korean: "카페에", english: "to a cafe", tags: ["place"] }),
  row("place-school", { kind: "place", korean: "학교에", english: "to school", tags: ["place"] }),
  row("place-home", { kind: "place", korean: "집에", english: "home", tags: ["place"] }),

  row("decoy-still", { kind: "decoy", extraKind: "time", korean: "아직", english: "still / yet", tags: ["time"] }),
  row("decoy-not-at-all", { kind: "decoy", extraKind: "frequency", korean: "전혀", english: "not at all", tags: ["frequency", "negative"] }),
  row("decoy-very", { kind: "decoy", extraKind: "degree", korean: "매우", english: "very", tags: ["degree"] }),
  row("decoy-nothing", { kind: "decoy", korean: "아무것도", english: "nothing", tags: ["indefinite", "negative"] }),
  row("decoy-everywhere", { kind: "decoy", korean: "어디나", english: "everywhere", tags: ["indefinite", "place"] }),
  row("decoy-please-give", { kind: "decoy", korean: "주세요", english: "please give me", tags: ["predicate"] }),
  row("decoy-not-copula", { kind: "decoy", korean: "아니에요", english: "is not", tags: ["predicate"] }),
  row("decoy-not-exist", { kind: "decoy", korean: "없어요", english: "does not exist / do not have", tags: ["predicate"] }),
];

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
  const report = {
    mode: commit ? "commit" : "dry-run",
    userId: USER_ID,
    existingCount: snapshot.size,
    seedCount: seedRows.length,
    additionCount: additions.length,
    additions,
  };

  fs.mkdirSync(path.dirname(REPORT_FILE), { recursive: true });
  fs.writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2));

  if (!commit) {
    console.log(`Dry run complete. Wrote ${REPORT_FILE}.`);
    console.log(`Would add ${additions.length} Pattern Lab rows.`);
    return;
  }

  let batch = db.batch();
  let operationCount = 0;
  let committed = 0;

  for (const seed of additions) {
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

  console.log(`Commit complete. Wrote ${committed} Pattern Lab rows.`);
  console.log(`Report written to ${REPORT_FILE}.`);
}

main().catch((error) => {
  console.error("Pattern Lab seed failed:", error);
  process.exit(1);
});
