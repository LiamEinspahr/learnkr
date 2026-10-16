import { GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, terminate } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import {
    EngineConfigSaveError,
    fetchEngineConfig,
    measureEngineConfig,
    saveEngineConfig,
    serializeEngineConfig,
} from "../../services/engineService";
import type { EngineConfigPayload } from "../../services/engineService";
import {
    FIRESTORE_MAXIMUM_DOCUMENT_BYTES,
    getFirestoreDocumentSize,
    getFirestoreValueSize,
} from "../../services/firestoreDocumentSize";
import { defaultEngineAlterationDefinitions } from "../structure/engine-alteration-definition/DefaultEngineAlterationDefinitions";
import { EnginePattern } from "../structure/engine-pattern/EnginePattern";
import { engineStructureTestData } from "./EngineStructureTestData";

/* Integration test of engine config storage against the LOCAL Firestore + Auth emulators — never
production (src/lib/firebase.ts connects to the emulators whenever it is not on the production
hostname, and under Node there is none). Run it with:

    firebase emulators:exec --only firestore,auth "npm run engine:test:storage"

Covers the size rules the save guard relies on, the split of patterns into their own documents,
loading and migrating a config written before the split, and the two refusals. */

let failureCount = 0;
let checkCount = 0;

function check(label: string, actual: unknown, expected: unknown): void {
    checkCount += 1;

    if (actual !== expected) {
        failureCount += 1;
        console.log(`  FAIL  ${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    }
}

function printSection(title: string): void {
    console.log(`\n////////////${title}/////////////`);
}

function patternsJson(config: EngineConfigPayload | null): string {
    return JSON.stringify(config ? serializeEngineConfig(config).patterns : null);
}

function buildConfig(patterns: EnginePattern[]): EngineConfigPayload {
    return {
        patterns,
        morphemes: engineStructureTestData.getMorphemes(),
        alterationDefinitions: [...defaultEngineAlterationDefinitions],
        generationProfiles: engineStructureTestData.getGenerationProfiles(),
        naturalnessTags: engineStructureTestData.getNaturalnessTags(),
        variantGroups: { ...engineStructureTestData.getVariantGroups() },
        variationControl: engineStructureTestData.getVariationControl(),
        morphemeTemplates: engineStructureTestData.getMorphemeTemplates(),
        patternTemplates: engineStructureTestData.getPatternTemplates(),
        alterationTemplates: engineStructureTestData.getAlterationTemplates(),
        constructionTemplates: engineStructureTestData.getConstructionTemplates(),
        configLists: { categories: ["Quantity"] },
    };
}

/* A copy with one field changed, built the way the editor builds one. */
function withNotes(pattern: EnginePattern, notes: string, id = pattern.getId()): EnginePattern {
    return new EnginePattern(
        id,
        pattern.getConstructionType(),
        pattern.getKoreanTemplate(),
        pattern.getEnglishTemplate(),
        pattern.getSlots(),
        pattern.getIsEnabled(),
        pattern.getTags(),
        notes,
        pattern.getNaturalnessTags(),
        pattern.getEnglishTemplatesByVariant()
    );
}

async function rejects(action: () => Promise<unknown>): Promise<unknown> {
    try {
        await action();
        return null;
    } catch (error) {
        return error;
    }
}

/* ---------------- size rules (no emulator needed) ---------------- */

printSection("Firestore size rules");

/* The worked example in Firestore's storage-size documentation: a task document at
users/jeff/tasks/my_task_id is 147 bytes. */
check("documentation example", getFirestoreDocumentSize(["users", "jeff", "tasks", "my_task_id"], {
    type: "Personal",
    done: false,
    priority: 1,
    description: "Learn Cloud Firestore",
}), 147);
check("string is UTF-8 bytes plus one", getFirestoreValueSize("먹다"), 7);
check("number is 8", getFirestoreValueSize(3.5), 8);
check("null is 1", getFirestoreValueSize(null), 1);
check("array sums its elements", getFirestoreValueSize(["a", true, 2]), 2 + 1 + 8);
check("map counts keys and values", getFirestoreValueSize({ ab: { c: "" } }), 3 + 2 + 1);
check("undefined map entries are not stored", getFirestoreValueSize({ a: undefined, b: 1 }), 2 + 8);

/* ---------------- emulator ---------------- */

const credential = await signInWithCredential(
    auth,
    GoogleAuthProvider.credential(JSON.stringify({
        email: "lweinspahr@gmail.com",
        email_verified: true,
        sub: `engine-storage-test-${Date.now()}`,
    }))
);
const userId = credential.user.uid;
const mainRef = doc(db, "users", userId, "engineConfig", "current");
const patternsRef = collection(db, "users", userId, "engineConfig", "current", "patterns");
const basePatterns = engineStructureTestData.getPatterns();

printSection("Size boundary agrees with the server");

/* A document padded to exactly the limit by this module's count must be accepted, and one byte
more refused. If the count were off, one of these would flip. */
{
    const probePath = ["users", userId, "sizeProbe", "probe"];
    const paddingFor = (targetBytes: number) => "x".repeat(targetBytes - getFirestoreDocumentSize(probePath, { padding: "" }));
    const probeRef = doc(db, "users", userId, "sizeProbe", "probe");
    const atLimit = { padding: paddingFor(FIRESTORE_MAXIMUM_DOCUMENT_BYTES) };
    const overLimit = { padding: paddingFor(FIRESTORE_MAXIMUM_DOCUMENT_BYTES + 1) };

    check("padded probe measures exactly the limit", getFirestoreDocumentSize(probePath, atLimit), FIRESTORE_MAXIMUM_DOCUMENT_BYTES);
    check("a document at the limit is accepted", await rejects(() => setDoc(probeRef, atLimit)), null);
    check("one byte over is refused", (await rejects(() => setDoc(probeRef, overLimit))) !== null, true);
    await deleteDoc(probeRef);
}

printSection("First save with nothing read yet");

await saveEngineConfig(userId, buildConfig(basePatterns));
{
    const mainData = (await getDoc(mainRef)).data() ?? {};
    const stored = await getDocs(patternsRef);

    check("main document holds no patterns", "patterns" in mainData, false);
    check("one document per pattern", stored.size, basePatterns.length);
    check("round trip keeps every pattern in order", patternsJson(await fetchEngineConfig(userId)), patternsJson(buildConfig(basePatterns)));
}

printSection("Config written before the split");

{
    /* Clear the subcollection and write the old shape: everything, patterns included, in one document. */
    for (const stored of (await getDocs(patternsRef)).docs) {
        await deleteDoc(stored.ref);
    }

    await setDoc(mainRef, JSON.parse(JSON.stringify(serializeEngineConfig(buildConfig(basePatterns)))));

    const legacy = await fetchEngineConfig(userId);

    check("loads patterns from the old list", patternsJson(legacy), patternsJson(buildConfig(basePatterns)));

    await saveEngineConfig(userId, legacy!);

    const mainData = (await getDoc(mainRef)).data() ?? {};

    check("first save moves them out of the main document", "patterns" in mainData, false);
    check("and into their own documents", (await getDocs(patternsRef)).size, basePatterns.length);
    check("migrated config loads the same", patternsJson(await fetchEngineConfig(userId)), patternsJson(buildConfig(basePatterns)));
}

printSection("Edits, renames, deletes, reorder");

{
    const [first, second, ...rest] = basePatterns;
    const edited = [withNotes(second, "edited"), withNotes(first, first.getNotes(), `${first.getId()}Renamed`), ...rest.slice(1)];

    await saveEngineConfig(userId, buildConfig(edited));

    const loaded = await fetchEngineConfig(userId);
    const storedIds = new Set((await getDocs(patternsRef)).docs.map((stored) => stored.data().id as string));

    check("edited, renamed, removed and reordered patterns load as saved", patternsJson(loaded), patternsJson(buildConfig(edited)));
    check("renamed pattern's old document is gone", storedIds.has(first.getId()), false);
    check("removed pattern's document is gone", storedIds.has(rest[0].getId()), false);
    check("document count follows the list", storedIds.size, edited.length);
}

printSection("Unchanged saves write nothing");

{
    /* The Engine page puts a loaded config back into state, and its autosave then saves it.
    updatedAt is stamped on every write of the main document, so it shows whether one happened. */
    const mainWrittenAt = async () => ((await getDoc(mainRef)).data()?.updatedAt as { toMillis(): number }).toMillis();
    const patternNotes = async (id: string) =>
        (await getDocs(patternsRef)).docs.find((stored) => stored.data().id === id)?.data().notes as string;
    const loaded = (await fetchEngineConfig(userId))!;
    const before = await mainWrittenAt();

    await saveEngineConfig(userId, loaded);
    check("saving a just-loaded config leaves the main document alone", await mainWrittenAt(), before);

    const target = loaded.patterns[0];
    const patternOnly = { ...loaded, patterns: [withNotes(target, "pattern-only edit"), ...loaded.patterns.slice(1)] };

    await saveEngineConfig(userId, patternOnly);
    check("a pattern edit writes that pattern", await patternNotes(target.getId()), "pattern-only edit");
    check("and not the main document", await mainWrittenAt(), before);

    await saveEngineConfig(userId, { ...patternOnly, naturalnessTags: [...patternOnly.naturalnessTags, "storageTestTag"] });
    check("a change outside patterns writes the main document", (await mainWrittenAt()) > before, true);

    await saveEngineConfig(userId, loaded);
}

printSection("Overlapping saves");

{
    /* Autosave can start a save while the previous one is still writing. Changing a pattern and
    changing it back must end on the second state, not on whichever write landed last. */
    const changed = basePatterns.map((pattern, index) => (index === 0 ? withNotes(pattern, "intermediate") : pattern));
    const saves = [
        saveEngineConfig(userId, buildConfig(changed)),
        saveEngineConfig(userId, buildConfig(basePatterns)),
    ];

    await Promise.all(saves);
    check("ends on the last state saved", patternsJson(await fetchEngineConfig(userId)), patternsJson(buildConfig(basePatterns)));
}

printSection("Refusals");

{
    const before = patternsJson(await fetchEngineConfig(userId));
    const duplicate = await rejects(() => saveEngineConfig(userId, buildConfig([...basePatterns, basePatterns[0]])));

    check("duplicate pattern id is refused", duplicate instanceof EngineConfigSaveError, true);
    check("refusal names the id", String((duplicate as Error).message).includes(basePatterns[0].getId()), true);

    const huge = withNotes(basePatterns[0], "x".repeat(FIRESTORE_MAXIMUM_DOCUMENT_BYTES));
    const hugeConfig = buildConfig([huge, ...basePatterns.slice(1)]);
    const report = measureEngineConfig(userId, hugeConfig);
    const oversized = await rejects(() => saveEngineConfig(userId, hugeConfig));

    check("report finds the oversized pattern", report.largestPattern?.id, huge.getId());
    check("oversized pattern is refused", oversized instanceof EngineConfigSaveError, true);
    check("refusal names the pattern", String((oversized as Error).message).includes(huge.getId()), true);
    check("nothing was written by either refusal", patternsJson(await fetchEngineConfig(userId)), before);
}

/* Closes the Firestore connection so Node can exit. */
await terminate(db);

console.log(`\nRan ${checkCount} checks.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} engine storage check(s) failed.`);
}

console.log("All engine storage checks passed.");
