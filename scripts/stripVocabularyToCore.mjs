import fs from "node:fs";
import path from "node:path";
import admin from "firebase-admin";

/* Strips every stored vocabulary word down to the fields the table still shows, and puts the
review dates on the new footing.

Two things happen per word.

Fields: the engine-era metadata — parts of speech, slot roles, tag sets, pattern compatibility,
usage profiles, honorific levels, proficiency level — is dropped. Sentence generation reads the
engine's own lexicon now, so none of it has a consumer. The doc is rewritten wholesale rather
than patched, which is what guarantees nothing is left behind.

Review state: needsReview stops being stored. It is derived from lastReviewed by the app (due
unless reviewed within REVIEW_INTERVAL_MONTHS), so a stored copy could only go stale. The
existing flag is not thrown away — it decides what the date becomes:

  needsReview true                  -> lastReviewed null   (it is due; say so)
  lastReviewed older than 2 months  -> lastReviewed null   (its window already ran out)
  otherwise                         -> lastReviewed kept

Dry run by default. Pass --commit to write.

    node scripts/stripVocabularyToCore.mjs
    node scripts/stripVocabularyToCore.mjs --commit
*/

const USER_ID = "Ti8YmHPI2CVHiUs8o6pzWVG5Lfs1";
const SERVICE_ACCOUNT_FILE = "serviceAccountKey.json";
const REPORT_FILE = "scripts/vocab-strip-preview.json";

/* Mirrors REVIEW_INTERVAL_MONTHS in src/pages/vocabulary-page/vocabularyReview.ts. This is
plain Node and cannot import the TypeScript, so the two have to be kept in step by hand. */
const REVIEW_INTERVAL_MONTHS = 2;

const KEPT_FIELDS = [
  "id",
  "korean",
  "english",
  "lastReviewed",
  "lastModified",
  "nuance",
  "extraNotes",
];

const commit = process.argv.includes("--commit");

function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value.toDate === "function") return value.toDate();

  const parsed = new Date(value);

  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function isReviewExpired(lastReviewed, now) {
  if (lastReviewed === null) return true;

  const expiryDate = new Date(lastReviewed);
  expiryDate.setMonth(expiryDate.getMonth() + REVIEW_INTERVAL_MONTHS);

  return now.getTime() >= expiryDate.getTime();
}

function resolveLastReviewed(word, now) {
  /* An explicit "needs review" outranks whatever date is sitting there. Words added through the
  old form were stamped with the creation date even when flagged for review, so trusting the
  date alone would mark a pile of never-reviewed words as freshly done. */
  if (word.needsReview === true) return null;

  const lastReviewed = toDate(word.lastReviewed);

  return isReviewExpired(lastReviewed, now) ? null : lastReviewed;
}

function buildCoreWord(word, now) {
  return {
    id: Number(word.id),
    korean: typeof word.korean === "string" ? word.korean : "",
    english: typeof word.english === "string" ? word.english : "",
    lastReviewed: resolveLastReviewed(word, now),
    lastModified: toDate(word.lastModified) ?? now,
    nuance: typeof word.nuance === "string" ? word.nuance : "",
    extraNotes: typeof word.extraNotes === "string" ? word.extraNotes : "",
  };
}

async function main() {
  const serviceAccount = JSON.parse(fs.readFileSync(SERVICE_ACCOUNT_FILE, "utf8"));

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });

  const db = admin.firestore();
  const collectionRef = db
    .collection("users")
    .doc(USER_ID)
    .collection("vocabularyWords");

  const snapshot = await collectionRef.get();
  const now = new Date();

  const removedFieldCounts = {};
  const rewrites = [];

  for (const docSnap of snapshot.docs) {
    const word = docSnap.data();
    const removedFields = Object.keys(word).filter(
      (field) => !KEPT_FIELDS.includes(field)
    );

    for (const field of removedFields) {
      removedFieldCounts[field] = (removedFieldCounts[field] ?? 0) + 1;
    }

    const coreWord = buildCoreWord(word, now);

    rewrites.push({
      docId: docSnap.id,
      korean: coreWord.korean,
      english: coreWord.english,
      removedFields,
      storedNeedsReview: word.needsReview ?? null,
      lastReviewedBefore: toDate(word.lastReviewed)?.toISOString() ?? null,
      lastReviewedAfter: coreWord.lastReviewed?.toISOString() ?? null,
      coreWord,
    });
  }

  const clearedCount = rewrites.filter(
    (rewrite) => rewrite.lastReviewedBefore !== null && rewrite.lastReviewedAfter === null
  ).length;

  const report = {
    mode: commit ? "commit" : "dry-run",
    projectId: serviceAccount.project_id,
    userId: USER_ID,
    generatedAt: now.toISOString(),
    wordCount: rewrites.length,
    keptFields: KEPT_FIELDS,
    removedFieldCounts,
    reviewDatesCleared: clearedCount,
    dueAfterMigration: rewrites.filter((rewrite) => rewrite.lastReviewedAfter === null).length,
    preview: rewrites.slice(0, 40),
  };

  fs.mkdirSync(path.dirname(REPORT_FILE), { recursive: true });
  fs.writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2));

  console.log(`Words: ${rewrites.length}`);
  console.log(`Fields to remove: ${Object.keys(removedFieldCounts).sort().join(", ") || "(none)"}`);
  console.log(`Review dates cleared: ${clearedCount}`);
  console.log(`Due after migration: ${report.dueAfterMigration}`);
  console.log(`Wrote ${REPORT_FILE}.`);

  if (!commit) {
    console.log("Dry run — nothing written. Re-run with --commit to apply.");
    return;
  }

  /* set() without merge replaces the document, so the dropped fields go with it. */
  let batch = db.batch();
  let operationCount = 0;
  let committed = 0;

  for (const rewrite of rewrites) {
    batch.set(collectionRef.doc(rewrite.docId), rewrite.coreWord);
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

  console.log(`Committed ${committed} document rewrites.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
