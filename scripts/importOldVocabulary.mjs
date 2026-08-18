import fs from "node:fs";
import admin from "firebase-admin";

const USER_ID = "Ti8YmHPI2CVHiUs8o6pzWVG5Lfs1";
const INPUT_FILE = "old_vocab_export.json";
const SERVICE_ACCOUNT_FILE = "serviceAccountKey.json";

const DEFAULT_LEVEL = "beginner 1";

const serviceAccount = JSON.parse(
  fs.readFileSync(SERVICE_ACCOUNT_FILE, "utf8")
);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const db = admin.firestore();

function buildVocabWord(row) {
  const id = Number(row.id);

  if (!id || !row.korean || !row.english) {
    throw new Error(`Invalid row: ${JSON.stringify(row)}`);
  }

  return {
    id,
    korean: String(row.korean).trim(),
    english: String(row.english).trim(),

    level: DEFAULT_LEVEL,
    honorificLevels: [],
    needsReview: true,
    nuance: "",
    extraNotes: "",
    partOfSpeech: "unknown",
    sentenceRole: "none",
    tags: [],
    semanticTags: [],
    objectTags: [],
    verbType: "unknown",
    naturalWith: [],
    allowedWith: [],
    blockedPatterns: [],
    naturalPatterns: [],
    englishPlacement: "none",
    usageProfile: {
      canBeSubject: false,
      canBeObject: false,
      canTakeObjectParticle: false,
      naturalAsRequestItem: false,
      naturalWithExistence: false,
    },
    source: "legacy-import",
    isPatternPiece: false,

    lastReviewed: new Date(),
    lastModified: new Date(),
  };
}

async function importVocabulary() {
  const rawData = fs.readFileSync(INPUT_FILE, "utf8");
  const rows = JSON.parse(rawData);

  if (!Array.isArray(rows)) {
    throw new Error("old_vocab_export.json must contain a JSON array.");
  }

  let batch = db.batch();
  let operationCount = 0;
  let totalImported = 0;

  for (const row of rows) {
    const word = buildVocabWord(row);

    const ref = db
      .collection("users")
      .doc(USER_ID)
      .collection("vocabularyWords")
      .doc(String(word.id));

    batch.set(ref, word);

    operationCount += 1;
    totalImported += 1;

    if (operationCount === 400) {
      await batch.commit();
      console.log(`Imported ${totalImported} words...`);

      batch = db.batch();
      operationCount = 0;
    }
  }

  if (operationCount > 0) {
    await batch.commit();
  }

  console.log(`Done. Imported ${totalImported} vocabulary words.`);
}

importVocabulary().catch((error) => {
  console.error("Import failed:", error);
  process.exit(1);
});
