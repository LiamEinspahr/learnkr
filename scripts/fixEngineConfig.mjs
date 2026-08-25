/* One-off repair pass over the saved engine config.
 *
 * Dry run by default — it prints what it would change and writes nothing:
 *     node scripts/fixEngineConfig.mjs
 *
 * Apply it, taking a timestamped local backup first:
 *     node scripts/fixEngineConfig.mjs --apply
 *
 * Credentials come from the Application Default Credentials the Firebase CLI
 * already uses, or from GOOGLE_APPLICATION_CREDENTIALS pointing at a service
 * account key.
 *
 * Every change is idempotent, so running it twice is a no-op.
 */

import { writeFileSync } from "node:fs";
import { cert, initializeApp, applicationDefault } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const PROJECT_ID = "learnkr-3f4f5";
const USER_ID = "Ti8YmHPI2CVHiUs8o6pzWVG5Lfs1";

const shouldApply = process.argv.includes("--apply");
const serviceAccountPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;

initializeApp({
    projectId: PROJECT_ID,
    credential: serviceAccountPath
        ? cert(serviceAccountPath)
        : applicationDefault(),
});

const changes = [];

function note(message) {
    changes.push(message);
}

/* ------------------------------------------------------------------ */
/* Morphemes                                                           */
/* ------------------------------------------------------------------ */

/* A particle slot links to its host so the alteration can read the host's
 * batchim, but that same link also filters candidates by shared tags. So a host
 * has to carry the tag of the particle it takes — the arrangement that already
 * makes 커피 and 잔 agree through drink_counter. Counters were tagged; particles
 * never were, which is why three patterns rendered without them. */
const PARTICLE_TAGS_BY_HOST = [
    { when: (m) => (m.tags ?? []).includes("eating_utensil"), tag: "instrumental_direction_particle" },
    { when: (m) => m.category === "Food", tag: "object_particle" },
    { when: (m) => m.category === "Food", tag: "topic_particle" },
];

function fixMorphemes(morphemes) {
    const next = morphemes.map((morpheme) => {
        let updated = morpheme;

        for (const rule of PARTICLE_TAGS_BY_HOST) {
            if (rule.when(updated) && !(updated.tags ?? []).includes(rule.tag)) {
                updated = { ...updated, tags: [...(updated.tags ?? []), rule.tag].sort() };
                note(`morpheme ${updated.id}: +tag ${rule.tag}`);
            }
        }

        /* An empty category matches no slot at all, so 친할머니 could never be
         * selected by anything. */
        if (updated.id === "dadsMom" && updated.category !== "Person") {
            updated = { ...updated, category: "Person" };
            note("morpheme dadsMom: category '' -> Person");
        }

        /* 저 is the humble pronoun for both 해요 and 합니다. Carrying only
         * "polite" would drop it from every formal sentence. */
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

    /* The object particle placeholder simply did not exist, so the objectParticle
     * slot had nothing to select even once its tags lined up. */
    if (!next.some((morpheme) => morpheme.id === "particle_object")) {
        next.push({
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
            notes: "Placeholder particle resolved by objectParticle.",
        });
        note("morpheme particle_object: created (을)");
    }

    return next;
}

/* ------------------------------------------------------------------ */
/* Patterns                                                            */
/* ------------------------------------------------------------------ */

function withSlotUpdate(pattern, slotId, update, message) {
    const slots = pattern.slots.map((slot) => {
        if (slot.id !== slotId) {
            return slot;
        }

        const updated = update(slot);

        if (updated !== slot) {
            note(`pattern ${pattern.id}.${slotId}: ${message}`);
        }

        return updated;
    });

    return { ...pattern, slots };
}

function fixPatterns(patterns) {
    return patterns.map((pattern) => {
        let next = pattern;

        if (next.id === "giveableItemRequest") {
            /* A linked slot can reach its fallback now, so a host with no counter
             * tag (선글라스) yields 개 instead of an incomplete sentence. */
            next = withSlotUpdate(next, "item_counter",
                (slot) => slot.fallbackMorphemeId === "counter_generic"
                    ? slot
                    : { ...slot, fallbackMorphemeId: "counter_generic" },
                "fallback -> counter_generic");
        }

        if (next.id === "eatFoodWithUtensil") {
            /* The particle alteration on the host itself is inert: its conditions
             * target linkedSlot and the host declares no link. The real work is
             * done by the particle slot beside it. */
            next = withSlotUpdate(next, "utensil",
                (slot) => (slot.alterationDefinitionIds ?? []).length === 0
                    ? slot
                    : { ...slot, alterationDefinitionIds: [] },
                "removed inert instrumentalDirectionParticle");

            next = withSlotUpdate(next, "instrumentParticle",
                (slot) => (slot.allowedTags ?? []).includes("instrumental_direction_particle")
                    ? slot
                    : { ...slot, allowedTags: ["instrumental_direction_particle"] },
                "allowedTags -> [instrumental_direction_particle]");

            next = withSlotUpdate(next, "objectParticle",
                (slot) => (slot.allowedTags ?? []).includes("object_particle")
                    ? slot
                    : { ...slot, allowedTags: ["object_particle"] },
                "allowedTags -> [object_particle]");
        }

        if (next.id === "foodStatement") {
            next = withSlotUpdate(next, "topic_particle",
                (slot) => (slot.allowedTags ?? []).includes("topic_particle")
                    ? slot
                    : { ...slot, allowedTags: ["topic_particle"] },
                "allowedTags -> [topic_particle]");
        }

        if (next.id === "feelingAsking") {
            /* The topic particle was attached to the person slot, where its
             * linkedSlot conditions resolve to nothing and no rule ever fires.
             * A particle needs its own slot pointing back at the host. */
            next = withSlotUpdate(next, "person",
                (slot) => (slot.alterationDefinitionIds ?? []).length === 0
                    ? slot
                    : { ...slot, alterationDefinitionIds: [] },
                "removed misplaced topicParticle");

            if (!next.slots.some((slot) => slot.id === "personParticle")) {
                next = {
                    ...next,
                    slots: [...next.slots, {
                        id: "personParticle",
                        kind: "morpheme",
                        category: "Particle",
                        role: "ParticleMarker",
                        isRequired: true,
                        chanceToInclude: 1,
                        allowedTags: ["topic_particle"],
                        blockedTags: [],
                        allowedMorphemeIds: [],
                        linkedSlotId: "person",
                        requiresSlotId: null,
                        fallbackMorphemeId: null,
                        requiredNumberSystem: null,
                        minNumericValue: null,
                        maxNumericValue: null,
                        alterationDefinitionIds: ["topicParticle"],
                        literalKorean: "",
                        literalEnglish: "",
                        notes: "Topic particle agreeing with the person's batchim.",
                    }],
                    koreanTemplate: "{person}{personParticle} {feeling}?",
                };
                note("pattern feelingAsking: added personParticle slot, template -> {person}{personParticle} {feeling}?");
            }

            /* The Korean is present tense; the English said "were they feeling". */
            if (next.englishTemplate.includes("were they feeling")) {
                next = {
                    ...next,
                    englishTemplate: next.englishTemplate.replace("were they feeling", "are they feeling"),
                };
                note("pattern feelingAsking: english tense -> are they feeling");
            }
        }

        return next;
    });
}

/* Every Person morpheme the person slot can draw needs the topic particle's tag,
 * for the same reason the foods do. */
function tagPersonHosts(morphemes) {
    return morphemes.map((morpheme) => {
        if (
            morpheme.category === "Person" &&
            !(morpheme.tags ?? []).includes("topic_particle")
        ) {
            note(`morpheme ${morpheme.id}: +tag topic_particle`);

            return { ...morpheme, tags: [...(morpheme.tags ?? []), "topic_particle"].sort() };
        }

        return morpheme;
    });
}

/* ------------------------------------------------------------------ */
/* Profiles                                                            */
/* ------------------------------------------------------------------ */

/* "neutral" is a property of a morpheme, not a speech level a sentence can be
 * written in. Rolling it matches no ending and excludes every morpheme that
 * declares a level. */
function fixProfiles(profiles) {
    return (profiles ?? []).map((profile) => {
        const registers = profile.registers ?? profile.preferredFormalities ?? [];
        const cleaned = registers.filter((register) => register !== "neutral");

        if (cleaned.length === registers.length && profile.registers !== undefined) {
            return profile;
        }

        note(`profile ${profile.id}: registers -> [${cleaned.join(", ")}]`);

        const next = { ...profile, registers: cleaned };
        delete next.preferredFormalities;

        return next;
    });
}

/* ------------------------------------------------------------------ */
/* Alteration definitions                                              */
/* ------------------------------------------------------------------ */

/* The 합니다 speech level, absent from the config entirely. The ㄹ rule has to
 * come first: 살다 drops its ㄹ before taking ㅂ니다, and a general batchim test
 * would otherwise produce 살습니다. */
const FORMAL_PRESENT = {
    id: "formalPresent",
    label: "Formal Present",
    korean: "습니다 / ㅂ니다",
    kind: "ending",
    canChangeHostWord: true,
    register: "formal",
    notes: "Deferential 합니다 speech level.",
    rules: [
        {
            id: "rieul-batchim",
            priority: 10,
            conditions: [
                { target: "currentSlot", type: "categoryIs", values: ["Action", "DescriptiveState"] },
                { target: "currentSlot", type: "finalBatchimIs", values: ["ㄹ"] },
            ],
            operations: [
                { target: "currentSlot", type: "removeEnding", value: "다" },
                { target: "currentSlot", type: "removeFinalBatchim", value: "ㄹ" },
                { target: "currentSlot", type: "attachFinalConsonant", value: "ㅂ" },
                { target: "currentSlot", type: "append", value: "니다" },
            ],
            notes: "살다 -> 삽니다.",
        },
        {
            id: "has-batchim",
            priority: 20,
            conditions: [
                { target: "currentSlot", type: "categoryIs", values: ["Action", "DescriptiveState"] },
                { target: "currentSlot", type: "hasBatchim", value: true },
            ],
            operations: [
                { target: "currentSlot", type: "removeEnding", value: "다" },
                { target: "currentSlot", type: "append", value: "습니다" },
            ],
            notes: "먹다 -> 먹습니다.",
        },
        {
            id: "no-batchim",
            priority: 30,
            conditions: [
                { target: "currentSlot", type: "categoryIs", values: ["Action", "DescriptiveState"] },
                { target: "currentSlot", type: "hasBatchim", value: false },
            ],
            operations: [
                { target: "currentSlot", type: "removeEnding", value: "다" },
                { target: "currentSlot", type: "attachFinalConsonant", value: "ㅂ" },
                { target: "currentSlot", type: "append", value: "니다" },
            ],
            notes: "가다 -> 갑니다, 하다 -> 합니다.",
        },
    ],
};

/* The two endings that already exist gain the level they produce, so a slot
 * listing all three conjugates to whichever one the profile rolled. */
const REGISTER_BY_DEFINITION_ID = {
    presentSimpleAEO: "casual",
    politePresent: "polite",
};

function fixAlterationDefinitions(definitions) {
    const next = definitions.map((definition) => {
        const register = REGISTER_BY_DEFINITION_ID[definition.id];

        if (register !== undefined && definition.register !== register) {
            note(`alteration ${definition.id}: register -> ${register}`);

            return { ...definition, register };
        }

        return definition;
    });

    if (!next.some((definition) => definition.id === "formalPresent")) {
        next.push(FORMAL_PRESENT);
        note("alteration formalPresent: created (습니다 / ㅂ니다)");
    }

    return next;
}

/* ------------------------------------------------------------------ */

/* Runs every transform over samples taken from the real config, so the logic can
 * be checked without credentials and without touching the live document. */
function runSelfTest() {
    const morphemes = [
        { id: "kitchenUtensilSpoon", korean: "숟가락", category: "Object", tags: ["cooking_utensil", "eating_utensil", "findable"], formality: "neutral" },
        { id: "bibimbap", korean: "비빔밥", category: "Food", tags: ["eatable", "meal", "rice"], formality: "neutral" },
        { id: "dadsMom", korean: "친할머니", category: "", tags: ["family_member", "older_person", "person"], formality: "polite" },
        { id: "IPolite", korean: "저", category: "Person", tags: ["I", "person"], formality: "polite" },
        { id: "friend", korean: "친구", category: "Person", tags: ["friend", "man", "woman"], formality: "casual" },
        { id: "counter_cup", korean: "잔", category: "Counter", tags: ["drink_counter"], formality: "neutral" },
    ];

    const patterns = [
        {
            id: "eatFoodWithUtensil",
            koreanTemplate: "{utensil}{instrumentParticle} {food}{objectParticle} 먹어요",
            englishTemplate: "you use {utensil} to eat {food}",
            slots: [
                { id: "utensil", category: "Object", allowedTags: ["eating_utensil"], alterationDefinitionIds: ["instrumentalDirectionParticle"] },
                { id: "food", category: "Food", allowedTags: [], alterationDefinitionIds: [] },
                { id: "instrumentParticle", category: "Particle", allowedTags: [], linkedSlotId: "utensil", alterationDefinitionIds: ["instrumentalDirectionParticle"] },
                { id: "objectParticle", category: "Particle", allowedTags: [], linkedSlotId: "food", alterationDefinitionIds: ["objectParticle"] },
            ],
        },
        {
            id: "feelingAsking",
            koreanTemplate: "{person} {feeling}?",
            englishTemplate: "As for {person}, were they feeling {feeling}?",
            slots: [
                { id: "feeling", category: "DescriptiveState", allowedTags: ["feeling", "person"], alterationDefinitionIds: ["politePresent"] },
                { id: "person", category: "Person", allowedTags: ["person"], blockedTags: ["I"], alterationDefinitionIds: ["topicParticle"] },
            ],
        },
        {
            id: "giveableItemRequest",
            koreanTemplate: "{item} {amount} {item_counter} 주세요",
            englishTemplate: "Can I have {amount} {item} {item_counter} please?",
            slots: [
                { id: "item", category: "Object", allowedTags: ["can_have_given_amount"], alterationDefinitionIds: [] },
                { id: "item_counter", category: "Counter", allowedTags: [], linkedSlotId: "item", fallbackMorphemeId: null, alterationDefinitionIds: [] },
            ],
        },
    ];

    const fixedMorphemes = tagPersonHosts(fixMorphemes(morphemes));
    const fixedPatterns = fixPatterns(patterns);
    const fixedProfiles = fixProfiles([
        { id: "politeConversation", kind: "register", preferredFormalities: ["neutral", "polite"] },
        { id: "casualConversation", kind: "register", preferredFormalities: ["neutral", "casual"] },
        { id: "kitchenFrame", kind: "semantic" },
    ]);
    const fixedDefinitions = fixAlterationDefinitions([
        { id: "presentSimpleAEO", rules: [] },
        { id: "politePresent", rules: [] },
        { id: "topicParticle", rules: [] },
    ]);

    console.log(`\n${changes.length} change(s) on the sample:\n`);
    changes.forEach((change) => console.log(`  ${change}`));

    const spoon = fixedMorphemes.find((m) => m.id === "kitchenUtensilSpoon");
    const bibimbap = fixedMorphemes.find((m) => m.id === "bibimbap");
    const eatPattern = fixedPatterns.find((p) => p.id === "eatFoodWithUtensil");
    const askPattern = fixedPatterns.find((p) => p.id === "feelingAsking");

    console.log("\nResults:");
    console.log(`  숟가락 tags:            ${spoon.tags.join(", ")}`);
    console.log(`  비빔밥 tags:            ${bibimbap.tags.join(", ")}`);
    console.log(`  IPolite formalities:   ${fixedMorphemes.find((m) => m.id === "IPolite").formalities.join(", ")}`);
    console.log(`  dadsMom category:      ${fixedMorphemes.find((m) => m.id === "dadsMom").category}`);
    console.log(`  particle_object:       ${fixedMorphemes.some((m) => m.id === "particle_object") ? "created" : "MISSING"}`);
    console.log(`  counter_cup untouched: ${fixedMorphemes.find((m) => m.id === "counter_cup").tags.join(", ")}`);
    console.log(`  feelingAsking korean:  ${askPattern.koreanTemplate}`);
    console.log(`  feelingAsking english: ${askPattern.englishTemplate}`);
    console.log(`  feelingAsking slots:   ${askPattern.slots.map((s) => s.id).join(", ")}`);
    console.log(`  utensil alterations:   [${(eatPattern.slots.find((s) => s.id === "utensil").alterationDefinitionIds ?? []).join(", ")}]`);
    console.log(`  objectParticle tags:   [${eatPattern.slots.find((s) => s.id === "objectParticle").allowedTags.join(", ")}]`);
    console.log(`  item_counter fallback: ${fixedPatterns.find((p) => p.id === "giveableItemRequest").slots.find((s) => s.id === "item_counter").fallbackMorphemeId}`);
    console.log(`  politeConversation:    registers [${fixedProfiles[0].registers.join(", ")}]`);
    console.log(`  formalPresent:         ${fixedDefinitions.some((d) => d.id === "formalPresent") ? "created" : "MISSING"}`);

    /* Re-running must be a no-op, or an accidental second run would keep piling
     * tags on and duplicating slots. */
    const changeCountAfterFirstPass = changes.length;
    tagPersonHosts(fixMorphemes(fixedMorphemes));
    fixPatterns(fixedPatterns);
    fixProfiles(fixedProfiles);
    fixAlterationDefinitions(fixedDefinitions);

    console.log(`\nSecond pass added ${changes.length - changeCountAfterFirstPass} change(s) — should be 0.`);
}

async function main() {
    if (process.argv.includes("--selftest")) {
        runSelfTest();
        return;
    }

    const firestore = getFirestore();
    const reference = firestore.doc(`users/${USER_ID}/engineConfig/current`);
    const snapshot = await reference.get();

    if (!snapshot.exists) {
        throw new Error("No engine config found at that path.");
    }

    const config = snapshot.data();

    const updated = {
        ...config,
        morphemes: tagPersonHosts(fixMorphemes(config.morphemes ?? [])),
        patterns: fixPatterns(config.patterns ?? []),
        alterationDefinitions: fixAlterationDefinitions(config.alterationDefinitions ?? []),
        generationProfiles: fixProfiles(
            config.generationProfiles ?? [
                ...(config.semanticFrames ?? []).map((frame) => ({ ...frame, kind: "semantic" })),
                ...(config.registerProfiles ?? []).map((profile) => ({ ...profile, kind: "register" })),
            ]
        ),
    };

    delete updated.semanticFrames;
    delete updated.registerProfiles;

    console.log(`\n${changes.length} change(s):\n`);
    changes.forEach((change) => console.log(`  ${change}`));

    if (changes.length === 0) {
        console.log("\nNothing to do — the config already has every fix.");
        return;
    }

    if (!shouldApply) {
        console.log("\nDry run. Re-run with --apply to write these.");
        return;
    }

    const backupPath = `engine-config-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    writeFileSync(backupPath, JSON.stringify(config, null, 2), "utf8");
    console.log(`\nBacked up the current document to ${backupPath}`);

    await reference.set(updated);
    console.log("Applied.");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
