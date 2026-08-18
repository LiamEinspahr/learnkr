import fs from "node:fs";
import path from "node:path";
import admin from "firebase-admin";

const USER_ID = "Ti8YmHPI2CVHiUs8o6pzWVG5Lfs1";
const SERVICE_ACCOUNT_FILE = "serviceAccountKey.json";
const REPORT_FILE = "scripts/pattern-lab-compatibility-backfill-preview.json";

const commit = process.argv.includes("--commit");
const overwrite = process.argv.includes("--overwrite");

const activityTags = ["activity", "chore", "task"];
const placeTags = ["place", "destination", "workplace"];
const mediaTags = ["movie", "music", "book"];
const noPossessTags = [...activityTags, ...placeTags, "path", "weather"];

const noObjectFrames = new Set(["intransitive", "fixed-subject", "weather", "motion"]);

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

function tagsOf(word) {
  return Array.isArray(word.tags) ? word.tags : [];
}

function hasTag(tags, values) {
  return tags.some((tag) => values.includes(tag));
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
  return nounType;
}

function inferCanPossess(tags) {
  return !hasTag(tags, noPossessTags);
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

function shouldSet(word, key) {
  if (overwrite) return true;
  return word[key] === undefined || word[key] === null || word[key] === "";
}

function setIfMissing(patch, word, key, value) {
  if (value === undefined) return;
  if (shouldSet(word, key)) patch[key] = value;
}

function buildPatch(word) {
  const patch = {};
  const tags = tagsOf(word);

  if (word.kind === "noun") {
    const nounType = shouldSet(word, "nounType")
      ? inferNounType(tags)
      : word.nounType;

    setIfMissing(patch, word, "nounType", nounType);
    setIfMissing(patch, word, "comparableGroup", inferComparableGroup(tags, nounType));
    setIfMissing(patch, word, "canPossess", inferCanPossess(tags));
  }

  if (word.kind === "action") {
    const actionFrame = inferActionFrame(word);

    setIfMissing(patch, word, "actionFrame", actionFrame);
    setIfMissing(patch, word, "noObject", inferNoObject(word, actionFrame));
    setIfMissing(patch, word, "objectTags", inferObjectTags(word));
  }

  if (word.kind === "adjective") {
    setIfMissing(patch, word, "subjectTags", inferSubjectTags(word));
  }

  if (Object.keys(patch).length === 0) return null;

  return omitUndefined({
    ...patch,
    lastModified: new Date(),
  });
}

async function main() {
  const serviceAccount = JSON.parse(fs.readFileSync(SERVICE_ACCOUNT_FILE, "utf8"));
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });

  const db = admin.firestore();
  const collectionRef = db.collection("users").doc(USER_ID).collection("patternLabWords");
  const snapshot = await collectionRef.get();
  const updates = snapshot.docs
    .map((docSnap) => {
      const word = { id: docSnap.id, ...docSnap.data() };
      const patch = buildPatch(word);
      return patch
        ? {
            id: docSnap.id,
            korean: word.korean,
            english: word.english,
            kind: word.kind,
            patch,
          }
        : null;
    })
    .filter(Boolean);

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
  console.error("Pattern Lab compatibility backfill failed:", error);
  process.exit(1);
});
