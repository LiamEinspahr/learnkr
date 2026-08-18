import fs from "node:fs";
import path from "node:path";
import admin from "firebase-admin";

const USER_ID = "Ti8YmHPI2CVHiUs8o6pzWVG5Lfs1";
const SERVICE_ACCOUNT_FILE = "serviceAccountKey.json";
const REPORT_FILE = "scripts/pattern-lab-conversion-preview.json";

const commit = process.argv.includes("--commit");

const vocabPatternFields = [
  "partOfSpeech",
  "sentenceRole",
  "tags",
  "semanticTags",
  "objectTags",
  "verbType",
  "naturalWith",
  "allowedWith",
  "blockedPatterns",
  "naturalPatterns",
  "englishPlacement",
  "usageProfile",
  "source",
  "isPatternPiece",
  "modifierKind",
];

const validExtraKinds = new Set([
  "time",
  "frequency",
  "degree",
  "quantifier",
  "pronoun",
]);

function normalizeKorean(value) {
  return String(value ?? "")
    .replace(/\u3000/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function slugify(value) {
  const ascii = String(value ?? "")
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);

  return ascii || Buffer.from(String(value ?? ""), "utf8").toString("hex").slice(0, 32);
}

function unique(values) {
  return [...new Set(values.filter(Boolean))].sort();
}

function hasTag(word, tag) {
  return [...(word.tags ?? []), ...(word.semanticTags ?? [])].includes(tag);
}

function isPatternCandidate(word) {
  if (word.isPatternPiece) return true;
  if (word.source === "screenshot") return true;
  if (word.modifierKind) return true;
  if (["adverb", "pronoun", "determiner", "particle", "pattern"].includes(word.partOfSpeech)) {
    return true;
  }
  if (["time", "modifier", "connector"].includes(word.sentenceRole)) return true;

  return false;
}

function inferExtraKind(word) {
  const english = String(word.english ?? "").toLowerCase();

  if (word.modifierKind && validExtraKinds.has(word.modifierKind)) {
    return word.modifierKind;
  }
  if (word.sentenceRole === "time" || hasTag(word, "time")) return "time";
  if (
    hasTag(word, "frequency") ||
    ["often", "frequently", "always", "usually", "normally", "sometimes", "never", "rarely"].some((term) =>
      english.includes(term)
    )
  ) return "frequency";
  if (
    hasTag(word, "degree") ||
    ["very", "really", "extremely", "quite", "fairly", "slightly"].some((term) =>
      english.includes(term)
    )
  ) return "degree";
  if (
    hasTag(word, "quantifier") ||
    ["many", "much", "several", "each", "both", "at least", "at most", "more", "less"].some((term) =>
      english.includes(term)
    )
  ) return "quantifier";
  if (word.partOfSpeech === "pronoun" || hasTag(word, "pronoun")) return "pronoun";

  return null;
}

function inferKind(word) {
  const extraKind = inferExtraKind(word);
  if (extraKind) return "extra";
  if (word.sentenceRole === "place" || hasTag(word, "place")) return "place";
  if (word.partOfSpeech === "particle" || word.partOfSpeech === "pattern") return "decoy";

  return null;
}

function inferTenseTags(word, extraKind) {
  const tags = new Set([...(word.tags ?? []), ...(word.semanticTags ?? [])]);
  if (extraKind !== "time") return [];

  return ["present", "past", "future"].filter((tense) => tags.has(tense));
}

function makePatternLabWord(word) {
  const kind = inferKind(word);
  if (!kind) return null;

  const extraKind = kind === "extra" ? inferExtraKind(word) : null;
  const tags = unique([...(word.tags ?? []), ...(word.semanticTags ?? [])]);
  const converted = {
    id: `vocab-${word.id}-${slugify(word.korean)}`,
    kind,
    korean: normalizeKorean(word.korean),
    english: String(word.english ?? "").trim(),
    tags,
    enabled: kind !== "decoy",
    source: "vocab-promoted",
    createdAt: new Date(),
    lastModified: new Date(),
    originalVocabularyId: word.id,
  };

  if (extraKind) converted.extraKind = extraKind;
  const tenseTags = inferTenseTags(word, extraKind);
  if (tenseTags.length > 0) converted.tenseTags = tenseTags;
  if (Array.isArray(word.objectTags) && word.objectTags.length > 0) {
    converted.objectTags = word.objectTags;
  }
  if (Array.isArray(word.blockedPatterns) && word.blockedPatterns.length > 0) {
    converted.blockedPatterns = word.blockedPatterns
      .map((value) => Number(value))
      .filter(Number.isFinite);
  }

  return converted;
}

async function main() {
  const serviceAccount = JSON.parse(fs.readFileSync(SERVICE_ACCOUNT_FILE, "utf8"));
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });

  const db = admin.firestore();
  const vocabRef = db.collection("users").doc(USER_ID).collection("vocabularyWords");
  const patternRef = db.collection("users").doc(USER_ID).collection("patternLabWords");

  const [vocabSnapshot, patternSnapshot] = await Promise.all([
    vocabRef.get(),
    patternRef.get(),
  ]);

  const existingPatternIds = new Set(patternSnapshot.docs.map((docSnap) => docSnap.id));
  const candidates = vocabSnapshot.docs
    .map((docSnap) => ({ docId: docSnap.id, ...docSnap.data() }))
    .filter(isPatternCandidate);
  const vocabCleanupDocs = vocabSnapshot.docs
    .map((docSnap) => ({ docId: docSnap.id, ...docSnap.data() }))
    .filter((word) => vocabPatternFields.some((field) => field in word));
  const skipped = [];
  const converted = [];

  for (const word of candidates) {
    const patternWord = makePatternLabWord(word);
    if (!patternWord) {
      skipped.push({
        id: word.id,
        korean: word.korean,
        english: word.english,
        reason: "No safe Pattern Lab kind could be inferred.",
      });
      continue;
    }

    if (existingPatternIds.has(patternWord.id)) continue;
    converted.push(patternWord);
  }

  const report = {
    mode: commit ? "commit" : "dry-run",
    userId: USER_ID,
    vocabularyCount: vocabSnapshot.size,
    existingPatternLabCount: patternSnapshot.size,
    candidateCount: candidates.length,
    conversionCount: converted.length,
    cleanupDocCount: vocabCleanupDocs.length,
    cleanupFields: vocabPatternFields,
    skippedCount: skipped.length,
    converted,
    skipped,
  };

  fs.mkdirSync(path.dirname(REPORT_FILE), { recursive: true });
  fs.writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2));

  if (!commit) {
    console.log(`Dry run complete. Wrote ${REPORT_FILE}.`);
    console.log(`Would convert ${converted.length} vocabulary pattern items.`);
    console.log(`Would remove Pattern Lab fields from ${vocabCleanupDocs.length} vocabulary rows.`);
    console.log(`Skipped ${skipped.length} candidates.`);
    return;
  }

  let batch = db.batch();
  let operationCount = 0;
  let copiedCount = 0;
  let cleanupCount = 0;

  for (const word of converted) {
    batch.set(patternRef.doc(word.id), word, { merge: true });
    operationCount += 1;

    if (operationCount === 400) {
      await batch.commit();
      copiedCount += operationCount;
      batch = db.batch();
      operationCount = 0;
    }
  }

  if (operationCount > 0) {
    await batch.commit();
    copiedCount += operationCount;
  }

  const deletePatch = Object.fromEntries(
    vocabPatternFields.map((field) => [field, admin.firestore.FieldValue.delete()])
  );

  batch = db.batch();
  operationCount = 0;

  for (const word of vocabCleanupDocs) {
    batch.update(vocabRef.doc(word.docId), deletePatch);
    operationCount += 1;

    if (operationCount === 400) {
      await batch.commit();
      cleanupCount += operationCount;
      batch = db.batch();
      operationCount = 0;
    }
  }

  if (operationCount > 0) {
    await batch.commit();
    cleanupCount += operationCount;
  }

  console.log(`Commit complete. Copied ${copiedCount} Pattern Lab rows.`);
  console.log(`Removed Pattern Lab fields from ${cleanupCount} vocabulary rows.`);
  console.log(`Report written to ${REPORT_FILE}.`);
}

main().catch((error) => {
  console.error("Pattern item conversion failed:", error);
  process.exit(1);
});
