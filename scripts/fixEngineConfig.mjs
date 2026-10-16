/* Repairs the saved engine config against the current schema.
 *
 * Check what it would do, without credentials and without touching Firestore:
 *     node scripts/fixEngineConfig.mjs --selftest
 *
 * Check against the live document:
 *     node scripts/fixEngineConfig.mjs
 *
 * Apply, taking a timestamped local backup first:
 *     node scripts/fixEngineConfig.mjs --apply
 *
 * Credentials come from Application Default Credentials, or from
 * GOOGLE_APPLICATION_CREDENTIALS pointing at a service account key.
 *
 * Every change is idempotent, so a second run is a no-op.
 */

import { writeFileSync } from "node:fs";

const PROJECT_ID = "learnkr-3f4f5";
const USER_ID = "Ti8YmHPI2CVHiUs8o6pzWVG5Lfs1";

const changes = [];

function note(message) {
    changes.push(message);
}

/* ------------------------------------------------------------------ */
/* Morphemes                                                           */
/* ------------------------------------------------------------------ */

/* Two patterns reference an object particle and the lexicon has none, so those slots had
 * nothing to select even once their tags lined up. */
const PARTICLE_OBJECT = {
    id: "particle_object",
    korean: "을",
    english: "object marker",
    category: "Particle",
    tags: ["object_particle", "particle"],
    naturalnessTags: [],
    isEnabled: true,
    formalities: [],
    numberSystem: null,
    numericValue: null,
    notes: "Placeholder particle resolved by the objectParticle alteration.",
};

function fixMorphemes(morphemes) {
    const next = morphemes.map((morpheme) => {
        let updated = morpheme;

        /* An empty category matches no slot at all, so 친할머니 can never be selected. */
        if (updated.id === "dadsMom" && updated.category !== "Person") {
            updated = { ...updated, category: "Person" };
            note("morpheme dadsMom: category -> Person");
        }

        /* 저 is the humble pronoun for both 해요 and 합니다, so carrying only "polite" would
         * drop it from every formal sentence. */
        if (updated.id === "IPolite") {
            const formalities = updated.formalities ?? (updated.formality ? [updated.formality] : []);

            if (!formalities.includes("formal")) {
                updated = { ...updated, formalities: ["polite", "formal"] };
                delete updated.formality;
                note("morpheme IPolite: formalities -> [polite, formal]");
            }
        }

        if (updated.id === "ICasual" && updated.formalities === undefined) {
            updated = { ...updated, formalities: ["casual"] };
            delete updated.formality;
            note("morpheme ICasual: formalities -> [casual]");
        }

        return updated;
    });

    if (!next.some((morpheme) => morpheme.id === PARTICLE_OBJECT.id)) {
        next.push(PARTICLE_OBJECT);
        note("morpheme particle_object: created (을)");
    }

    return next;
}

/* ------------------------------------------------------------------ */
/* Patterns                                                            */
/* ------------------------------------------------------------------ */

function updateSlot(pattern, slotId, update, message) {
    let changed = false;

    const slots = pattern.slots.map((slot) => {
        if (slot.id !== slotId) {
            return slot;
        }

        const updated = update(slot);

        if (updated !== slot) {
            changed = true;
        }

        return updated;
    });

    if (!changed) {
        return pattern;
    }

    note(`${pattern.id}.${slotId}: ${message}`);

    return { ...pattern, slots };
}

function setField(field, value) {
    return (slot) => (slot[field] === value ? slot : { ...slot, [field]: value });
}

function clearAlterations(slot) {
    return (slot.alterationDefinitionIds ?? []).length === 0
        ? slot
        : { ...slot, alterationDefinitionIds: [] };
}

const PERSON_PARTICLE_SLOT = {
    id: "personParticle",
    kind: "morpheme",
    category: "Particle",
    role: "ParticleMarker",
    isRequired: true,
    chanceToInclude: 1,
    allowedTags: [],
    blockedTags: [],
    allowedMorphemeIds: [],
    linkedSlotId: "person",
    requiresSlotId: null,
    excludedBySlotId: null,
    /* Person morphemes carry no particle tag, so agreement finds nothing and the fallback is
     * what actually fills the slot. The alteration still reads the host's batchim, so 은/는
     * comes out right either way. */
    fallbackMorphemeId: "particle_topic",
    requiredNumberSystem: null,
    minNumericValue: null,
    maxNumericValue: null,
    alterationDefinitionIds: ["topicParticle"],
    literalKorean: "",
    literalEnglish: "",
    notes: "Topic particle agreeing with the person's batchim.",
};

function fixPatterns(patterns) {
    return patterns.map((pattern) => {
        let next = pattern;

        if (next.id === "eatFoodWithUtensil") {
            /* requiresSlotId still names alternativeQuestion, a slot that no longer exists.
             * A missing reference fails closed, so do_literal never appeared — and the question
             * mark requires it, so that never appeared either. */
            next = updateSlot(next, "do_literal",
                (slot) => (slot.requiresSlotId === null && slot.isRequired === false)
                    ? slot
                    : { ...slot, requiresSlotId: null, isRequired: false, chanceToInclude: 0.4 },
                "dangling requiresSlotId cleared, now optional at 0.4");

            /* Link agreement intersects tag lists and no particle shares a tag with a utensil
             * or a food, so both slots resolved to nothing. The fallback fills them, and the
             * alteration still reads the host to pick the right form. */
            next = updateSlot(next, "instrumentParticle",
                setField("fallbackMorphemeId", "particle_instrumental_direction"),
                "fallback -> particle_instrumental_direction");

            next = updateSlot(next, "objectParticle",
                setField("fallbackMorphemeId", "particle_object"),
                "fallback -> particle_object");

            /* Inert: its conditions target linkedSlot and the utensil declares no link. */
            next = updateSlot(next, "utensil", clearAlterations,
                "removed inert instrumentalDirectionParticle");

            /* The Korean hardcodes 먹어요, so there is no verb slot and no way for the Korean
             * to be past. A past English template would pair past English with present Korean. */
            const variantTemplates = next.englishTemplatesByVariant ?? {};

            if (Object.keys(variantTemplates).length > 0) {
                next = { ...next, englishTemplatesByVariant: {} };
                note("eatFoodWithUtensil: cleared tense English templates — the Korean has no verb slot");
            }
        }

        if (next.id === "feelingAsking") {
            /* topicParticle sat on the person slot itself, where its linkedSlot conditions
             * resolve to nothing and no rule ever fires. A particle needs its own slot. */
            next = updateSlot(next, "person", clearAlterations, "removed misplaced topicParticle");

            if (!next.slots.some((slot) => slot.id === "personParticle")) {
                next = {
                    ...next,
                    slots: [...next.slots, PERSON_PARTICLE_SLOT],
                    koreanTemplate: "{person}{personParticle} {feeling}?",
                };
                note("feelingAsking: added personParticle slot and referenced it in the template");
            }

            if (next.englishTemplate.includes("were they feeling")) {
                next = {
                    ...next,
                    englishTemplate: next.englishTemplate.replace("were they feeling", "are they feeling"),
                };
                note("feelingAsking: english tense -> are they feeling");
            }
        }

        if (next.id === "foodStatement") {
            next = updateSlot(next, "topic_particle",
                setField("fallbackMorphemeId", "particle_topic"),
                "fallback -> particle_topic");

            /* Required wins over the roll, so the 0.4 was dead. */
            next = updateSlot(next, "thisthat", setField("isRequired", false),
                "optional, so its chanceToInclude of 0.4 now applies");
        }

        return next;
    });
}

/* ------------------------------------------------------------------ */

function applyFixes(config) {
    return {
        ...config,
        morphemes: fixMorphemes(config.morphemes ?? []),
        patterns: fixPatterns(config.patterns ?? []),
    };
}

/* ------------------------------------------------------------------ */
/* Self test, using the patterns exactly as they are stored today      */
/* ------------------------------------------------------------------ */

function runSelfTest() {
    const config = {
        morphemes: [
            { id: "dadsMom", korean: "친할머니", category: "", tags: ["family_member"], formality: "polite" },
            { id: "IPolite", korean: "저", category: "Person", tags: ["I", "person"], formality: "polite" },
            { id: "particle_topic", korean: "은", category: "Particle", tags: ["topic_particle", "particle"] },
        ],
        patterns: [
            {
                id: "eatFoodWithUtensil",
                koreanTemplate: "{utensil}{instrumentParticle} {food}{objectParticle} 먹어요{questionmark_literal}",
                englishTemplate: "{do_literal} you use {utensil} to eat {food} {questionmark_literal}",
                englishTemplatesByVariant: { "tense:future": "", "tense:past": "Have you ate {food} using a {utensil}?" },
                slots: [
                    { id: "utensil", alterationDefinitionIds: ["instrumentalDirectionParticle"] },
                    { id: "food", isRequired: false },
                    { id: "objectParticle", linkedSlotId: "food", fallbackMorphemeId: null, alterationDefinitionIds: ["objectParticle"] },
                    { id: "instrumentParticle", linkedSlotId: "utensil", fallbackMorphemeId: null, alterationDefinitionIds: ["instrumentalDirectionParticle"] },
                    { id: "do_literal", kind: "literal", literalEnglish: "Do", isRequired: true, requiresSlotId: "alternativeQuestion" },
                    { id: "questionmark_literal", kind: "literal", literalKorean: "?", requiresSlotId: "do_literal" },
                ],
            },
            {
                id: "feelingAsking",
                koreanTemplate: "{person} {feeling}?",
                englishTemplate: "As for {person}, were they feeling {feeling}?",
                slots: [
                    { id: "feeling", alterationDefinitionIds: ["politePresent"] },
                    { id: "person", alterationDefinitionIds: ["topicParticle"], linkedSlotId: null },
                ],
            },
            {
                id: "foodStatement",
                koreanTemplate: "{thisthat} {foods}{topic_particle} {tastes}",
                englishTemplate: "{thisthat} {foods} tastes {tastes}",
                slots: [
                    { id: "thisthat", isRequired: true, chanceToInclude: 0.4 },
                    { id: "tastes" },
                    { id: "foods" },
                    { id: "topic_particle", linkedSlotId: "foods", fallbackMorphemeId: null },
                ],
            },
            { id: "weatherHappeningStatement", koreanTemplate: "{weatherHappening}", englishTemplate: "It is {weatherHappening}", slots: [{ id: "weatherHappening" }] },
        ],
    };

    const fixed = applyFixes(config);

    console.log(`\n${changes.length} change(s):\n`);
    changes.forEach((change) => console.log(`  ${change}`));

    const eat = fixed.patterns.find((pattern) => pattern.id === "eatFoodWithUtensil");
    const asking = fixed.patterns.find((pattern) => pattern.id === "feelingAsking");
    const food = fixed.patterns.find((pattern) => pattern.id === "foodStatement");
    const slotOf = (pattern, id) => pattern.slots.find((slot) => slot.id === id);

    console.log("\nResults:");
    console.log(`  do_literal requires:      ${slotOf(eat, "do_literal").requiresSlotId} (chance ${slotOf(eat, "do_literal").chanceToInclude})`);
    console.log(`  objectParticle fallback:  ${slotOf(eat, "objectParticle").fallbackMorphemeId}`);
    console.log(`  instrument fallback:      ${slotOf(eat, "instrumentParticle").fallbackMorphemeId}`);
    console.log(`  utensil alterations:      [${slotOf(eat, "utensil").alterationDefinitionIds.join(", ")}]`);
    console.log(`  eat variant templates:    ${JSON.stringify(eat.englishTemplatesByVariant)}`);
    console.log(`  feelingAsking korean:     ${asking.koreanTemplate}`);
    console.log(`  feelingAsking english:    ${asking.englishTemplate}`);
    console.log(`  feelingAsking slots:      ${asking.slots.map((slot) => slot.id).join(", ")}`);
    console.log(`  topic_particle fallback:  ${slotOf(food, "topic_particle").fallbackMorphemeId}`);
    console.log(`  thisthat required:        ${slotOf(food, "thisthat").isRequired}`);
    console.log(`  particle_object:          ${fixed.morphemes.some((m) => m.id === "particle_object") ? "created" : "MISSING"}`);
    console.log(`  weather pattern:          untouched (${fixed.patterns.find((p) => p.id === "weatherHappeningStatement").slots.length} slot)`);

    const afterFirstPass = changes.length;
    applyFixes(fixed);
    console.log(`\nSecond pass added ${changes.length - afterFirstPass} change(s) — should be 0.`);
}

/* ------------------------------------------------------------------ */

async function main() {
    if (process.argv.includes("--selftest")) {
        runSelfTest();
        return;
    }

    const { cert, initializeApp, applicationDefault } = await import("firebase-admin/app");
    const { getFirestore } = await import("firebase-admin/firestore");
    const serviceAccountPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;

    initializeApp({
        projectId: PROJECT_ID,
        credential: serviceAccountPath ? cert(serviceAccountPath) : applicationDefault(),
    });

    /* Patterns live one per document under the config (see engineService.ts). A config written
    before that split still has them in its own list, and is read from there. */
    const firestore = getFirestore();
    const reference = firestore.doc(`users/${USER_ID}/engineConfig/current`);
    const patternsReference = reference.collection("patterns");
    const [snapshot, patternSnapshot] = await Promise.all([reference.get(), patternsReference.get()]);

    if (!snapshot.exists) {
        throw new Error("No engine config found at that path.");
    }

    const storedPatterns = patternSnapshot.docs
        .map((document) => document.data())
        .sort((a, b) => a.position - b.position)
        .map(({ position: _position, ...pattern }) => pattern);
    const isSplit = storedPatterns.length > 0;
    const config = isSplit ? { ...snapshot.data(), patterns: storedPatterns } : snapshot.data();
    const updated = applyFixes(config);

    console.log(`\n${changes.length} change(s):\n`);
    changes.forEach((change) => console.log(`  ${change}`));

    if (changes.length === 0) {
        console.log("\nNothing to do — the config already has every fix.");
        return;
    }

    if (!process.argv.includes("--apply")) {
        console.log("\nDry run. Re-run with --apply to write these.");
        return;
    }

    const backupPath = `engine-config-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    writeFileSync(backupPath, JSON.stringify(config, null, 2), "utf8");
    console.log(`\nBacked up the current document to ${backupPath}`);

    if (!isSplit) {
        /* Same layout the app would migrate it to; the app reads either. */
        await reference.set(updated);
        console.log("Applied.");
        return;
    }

    const { patterns, ...mainDocument } = updated;
    const batch = firestore.batch();

    patterns.forEach((pattern, position) => {
        batch.set(patternsReference.doc(encodeURIComponent(pattern.id)), { ...pattern, position });
    });
    batch.set(reference, mainDocument);
    await batch.commit();
    console.log("Applied.");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
