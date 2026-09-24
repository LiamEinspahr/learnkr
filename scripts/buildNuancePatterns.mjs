/* Builds nuance-patterns.json: every live pattern, redeclared with the nuance learner notes from
pattern-nuance-notes.md, the grammar-named ids, widened two-clause pools, and the fixes that came
out of review.

The live set is composed the same way it was imported: the 2026-09-22 export, overlaid by
fixed-patterns.json, coverage-patterns.json and pattern-retag.json in that order. Two patterns were
edited in the app after those files were written, so those edits are re-applied here by hand.

Needs the engine's differentFromSlotId: the two-clause patterns now draw both clauses from one
verb pool and rely on it to stop 운동하고 운동해요.

Meant for a delete-all-then-import round trip. Before deleting anything, diff it against a fresh
export:
  node scripts/diffPatterns.mjs <fresh-export.json> nuance-patterns.json

Usage:
  node scripts/buildNuancePatterns.mjs
*/

import { readFileSync, writeFileSync } from "node:fs";

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

const live = readJson("engine-config-live-2026-09-22.json");
const overlays = ["fixed-patterns.json", "coverage-patterns.json", "pattern-retag.json"].map(readJson);

const patternsById = new Map(live.patterns.map((pattern) => [pattern.id, pattern]));
for (const overlay of overlays) {
    for (const pattern of overlay.patterns) {
        patternsById.set(pattern.id, pattern);
    }
}

const getPattern = (patternId) => {
    const pattern = patternsById.get(patternId);
    if (pattern === undefined) {
        throw new Error(`No pattern ${patternId}`);
    }
    return pattern;
};

const getSlot = (patternId, slotId) => {
    const slot = getPattern(patternId).slots.find((candidate) => candidate.id === slotId);
    if (slot === undefined) {
        throw new Error(`No slot ${patternId}.${slotId}`);
    }
    return slot;
};

/* Every field the engine stores, so a slot built here round-trips through EngineSlot unchanged. */
const slot = (fields) => ({
    kind: "morpheme",
    category: "",
    role: "",
    isRequired: true,
    chanceToInclude: 1,
    allowedTags: [],
    blockedTags: [],
    allowedMorphemeIds: [],
    linkedSlotId: null,
    requiresSlotId: null,
    excludedBySlotId: null,
    differentFromSlotId: null,
    fallbackMorphemeId: null,
    requiredNumberSystem: null,
    minNumericValue: null,
    maxNumericValue: null,
    alterationDefinitionIds: [],
    literalKorean: "",
    literalEnglish: "",
    notes: "",
    learnerNote: "",
    learnerNotesByMorphemeId: {},
    ...fields,
});

/* The standalone-verb pool: every intransitive action that needs no object or destination. The
irregular blocks keep out verbs whose connectors have no rule for them; none of today's pool is
irregular, so they only guard against future additions. */
const ACTIVITY_POOL = {
    category: "Action",
    role: "PredicateAction",
    allowedTags: ["verb_intransitive"],
    blockedTags: [
        "verb_motion", "honorable", "verb_speech",
        "digeut_irregular", "bieup_irregular", "hieut_irregular", "reu_irregular",
    ],
    allowedMorphemeIds: [],
};

/* ------------------------------------------------ new verbs */

/* Six everyday intransitives. They join every verb_intransitive pool, which is the point: the
connector patterns had five verbs to split between two clauses. None is irregular - 씻다 keeps
its ㅅ (씻어요), unlike 짓다 - so every existing rule already handles them. */
const newVerb = (id, korean, english, tags, notes) => ({
    id,
    korean,
    english,
    category: "Action",
    tags,
    naturalnessTags: ["common_spoken", "learner_friendly"],
    isEnabled: true,
    formalities: [],
    numberSystem: null,
    numericValue: null,
    notes,
    learnerNote: "",
});

const newVerbs = [
    newVerb("verb_toRest", "쉬다", "rest", ["verb_intransitive", "verb_body_action"], "쉬 + 어 does not contract: 쉬어요, 쉬었어요."),
    newVerb("verb_toStudy", "공부하다", "study", ["hada_verb", "verb_intransitive"], "Used here without an object; 공부를 하다 splits for short negation like any 하다 compound."),
    newVerb("verb_toWork", "일하다", "work", ["hada_verb", "verb_intransitive"], ""),
    newVerb("verb_toWash", "씻다", "wash", ["verb_intransitive", "verb_body_action"], "Regular despite the ㅅ: 씻어요, not 씨어요. Washing up, not washing an object."),
    newVerb("verb_toStroll", "산책하다", "walk", ["hada_verb", "verb_intransitive", "verb_body_action"], "Going for a walk. English is 'walk' so the (ing) hint reads 'walk(ing)'."),
    newVerb("verb_toCall", "전화하다", "call", ["hada_verb", "verb_intransitive", "verb_social_action"], "Making a phone call, with no one named."),
];

const jeMorpheme = {
    id: "I_possessive_honorific",
    korean: "제",
    english: "I",
    category: "Person",
    tags: ["I", "possessive"],
    naturalnessTags: ["common_spoken", "learner_friendly"],
    isEnabled: true,
    formalities: ["polite", "formal"],
    numberSystem: null,
    numericValue: null,
    notes: "Humble possessive/subject form of 저. Polite and formal only - 'honorific' is not a speech level the roll produces, so it used to be filtered out of every sentence.",
    learnerNote: "",
};

/* ------------------------------------------------ reportedJob: 라고 하다 */

Object.assign(getSlot("reportedJob", "sayVerb"), {
    allowedMorphemeIds: ["verb_toDo"],
    fallbackMorphemeId: "verb_toDo",
    notes: "하다, the neutral reporting verb: 의사라고 해요. 말하다 dwells on the act of speaking and sounds odd here.",
});

getPattern("reportedJob").notes =
    "Reaches quotedNounStatement. REQUIRES the patched definition in alteration-fixes.json, which produces only the 이라고/라고 marker; this pattern supplies 하다 as its own Action slot so the rolled ending conjugates it. 친구는 의사라고 해요.";

/* ------------------------------------------------ notThatJob: 아닐 거예요 is a guess */

getPattern("notThatJob").englishTemplatesByVariant["tense:future"] =
    "{person_first}{person_other} {am_lit}{is_lit} probably not a {job}";

/* ------------------------------------------------ connector patterns: one pool, two clauses */

/* Both clauses draw on the full activity pool; the second may not repeat the first. This replaces
the hand-split disjoint lists (자다/운동하다 before, 청소하다/요리하다 after) that capped these
patterns at four to six sentences each. */
const widenTwoActions = (patternId, act1Fallback, act2Fallback, act1Notes) => {
    const pattern = getPattern(patternId);
    const act1 = getSlot(patternId, "act1");
    const act2 = getSlot(patternId, "act2");

    Object.assign(act1, ACTIVITY_POOL, {
        fallbackMorphemeId: act1Fallback,
        notes: act1Notes,
    });

    Object.assign(act2, ACTIVITY_POOL, {
        differentFromSlotId: "act1",
        fallbackMorphemeId: act2Fallback,
        notes: "Clause two. Same pool as act1, never the same verb. Only this clause takes the rolled tense and speech level.",
    });

    return pattern;
};

widenTwoActions("andTwoClause", "verb_toExercise", "sleepCasual", "Clause one. The whole activity pool; act2 differs from it through differentFromSlotId rather than a hada/non-hada split.");
getPattern("andTwoClause").notes = "저는 운동하고 자요 / 청소하고 공부했어요. Only the second clause takes the ending.";

widenTwoActions("beforeSleepingClean", "sleepCasual", "verb_toClean", "Clause one. 기 is consonant-initial, so no irregular fires and ㄹ never drops.");
getPattern("beforeSleepingClean").notes = "Reaches beforeGiJeone. 자기 전에 씻어요 / 운동하기 전에 쉬었어요. Both clauses share one pool; differentFromSlotId stops 자기 전에 자요.";

widenTwoActions("afterExercisingSleep", "verb_toExercise", "sleepCasual", "Clause one. 고 나서 is consonant-initial, so one rule covers every verb.");
getPattern("afterExercisingSleep").notes = "Reaches afterGoNaseo. 운동하고 나서 씻어요 / 공부하고 나서 잤어요. Shared pool, second clause differs from the first.";

widenTwoActions("interruptedActivity", "verb_toStudy", "sleepCasual", "Clause one. 다가 is consonant-initial, so one rule covers every verb.");
getPattern("interruptedActivity").notes = "Reaches interruptedDaga. 공부하다가 잤어요 is the textbook case and is now reachable. Shared pool, second clause differs from the first.";

widenTwoActions("whileICookedFriendPlayed", "verb_toCook", "verb_toPlay", "Clause one. Present attributive 는 plus 동안, so ㄹ drops: 놀다 gives 노는 동안.");
getPattern("whileICookedFriendPlayed").notes = "Reaches duringNeunDongan. 제가 요리하는 동안 친구는 놀았어요. Two subjects, and the second clause differs from the first so the contrast means something.";

/* 면서 is two things at once, so 자다 is left out of both sides - 자면서 공부해요 is not a
thing a person does. That exclusion has to be by id, because 자다 is not retaggable by import. */
const SIMULTANEOUS = [
    "verb_toCook", "verb_toClean", "verb_toExercise", "verb_toStudy", "verb_toWork",
    "verb_toStroll", "verb_toWash", "verb_toRest", "verb_toPlay", "verb_toCall",
];

Object.assign(getSlot("whileCookingPlay", "act1"), {
    allowedTags: [],
    blockedTags: [],
    allowedMorphemeIds: SIMULTANEOUS,
    fallbackMorphemeId: "verb_toCook",
    notes: "Clause one. Every activity except 자다, which cannot overlap with anything.",
});

Object.assign(getSlot("whileCookingPlay", "act2"), {
    allowedTags: [],
    blockedTags: [],
    allowedMorphemeIds: [...SIMULTANEOUS, "speakCasual"],
    differentFromSlotId: "act1",
    fallbackMorphemeId: "speakCasual",
    notes: "Clause two. The same list plus 말하다, never the same verb as act1.",
});

getPattern("whileCookingPlay").notes = "Reaches simultaneousMyeonseo. 요리하면서 전화해요 / 산책하면서 말했어요. Same ㄹ-or-vowel split as conditionalMyeon.";

/* The first person of a 동안 clause is its subject, not the sentence topic: 제가/내가, never 저는. */
Object.assign(getSlot("whileICookedFriendPlayed", "person"), {
    allowedTags: [],
    allowedMorphemeIds: ["I_possessive", "I_possessive_honorific"],
    fallbackMorphemeId: "I_possessive",
    notes: "내 or 제, picked by the speechLevel roll, so the subject particle gives 내가/제가.",
});

Object.assign(getSlot("whileICookedFriendPlayed", "personParticle"), {
    allowedMorphemeIds: ["particle_subject"],
    fallbackMorphemeId: "particle_subject",
    alterationDefinitionIds: ["subjectParticle"],
    notes: "이/가, never 은/는: inside a 동안 clause the subject is not the sentence topic. 저는 요리하는 동안 was wrong; 제가 요리하는 동안 is right.",
});

Object.assign(getSlot("whenExercisingHappy", "act1"), ACTIVITY_POOL, {
    fallbackMorphemeId: "verb_toExercise",
    notes: "Clause one. The whole activity pool; 놀다 exercises the ㄹ rule and gives 놀 때.",
});
getPattern("whenExercisingHappy").notes = "Reaches whenEulTtae. 운동할 때 행복해요 / 쉴 때 즐거워요.";

Object.assign(getSlot("assoonasHomeSleep", "act2"), ACTIVITY_POOL, {
    fallbackMorphemeId: "sleepCasual",
    notes: "Clause two. The whole activity pool. Only this clause takes the rolled tense and speech level.",
});
getPattern("assoonasHomeSleep").notes = "Reaches assoonasJamaja. 집에 오자마자 씻었어요. Arrival is the natural home of 자마자, so clause one stays 오다/가다 with a place; clause two is open.";

/* Habits and skills you can measure the age of. 자다 and 씻다 would give 씻은 지 삼 년. */
Object.assign(getSlot("sinceIStartedYears", "act1"), {
    allowedMorphemeIds: ["verb_toExercise", "verb_toCook", "verb_toPractice", "verb_toStudy", "verb_toWork", "verb_toStroll"],
    fallbackMorphemeId: "verb_toExercise",
    notes: "Clause one. Activities you take up and keep doing, so the elapsed time means something.",
});
Object.assign(getPattern("sinceIStartedYears").englishTemplatesByVariant, {
    "tense:present": "It's been {number} {counter} since {person} started {act1}(ing)",
    "tense:past": "It has been {number} {counter} since {person} started {act1}(ing)",
});
getPattern("sinceIStartedYears").notes = "Reaches sinceEunJi. 한국어를 배운 지 삼 년 됐어요. Korean reports elapsed time with past 됐어요 where English says 'it has been', so the past roll carries the present-perfect English.";

Object.assign(getSlot("realizedWhileDoing", "act1"), {
    allowedMorphemeIds: ["verb_toExercise", "verb_toCook", "verb_toRead", "verb_toStudy", "verb_toWork", "verb_toStroll"],
    fallbackMorphemeId: "verb_toExercise",
    notes: "Clause one. Activities you keep at long enough to form a view of.",
});

/* 만들다 had no object, so 만들려면 left the learner asking 'make what?'. */
Object.assign(getSlot("intentThenPractice", "goal"), {
    allowedMorphemeIds: ["verb_toCook", "verb_toExercise"],
    fallbackMorphemeId: "verb_toCook",
    notes: "Clause one. Skills you can get better at, so 'practise' is sensible advice. Action only: 추우려면 is not Korean.",
});

/* 아/어도 needs clause one to be an obstacle. 행복해도 운동해요 ('even though I'm happy') reads
backwards, so the pool is the feelings that plausibly get in the way. Named by id because the
existing feeling morphemes cannot be retagged through an import. */
Object.assign(getSlot("evenIfTiredExercise", "state"), {
    allowedTags: [],
    blockedTags: [],
    allowedMorphemeIds: ["feelTired", "weatherCold", "weatherHot", "feelStressed", "feelUpset", "feelShy"],
    fallbackMorphemeId: "feelTired",
    notes: "Clause one. Only feelings that are an obstacle, so 'even if' reads the right way round. 춥다/덥다/부끄럽다 exercise the ㅂ rule (추워도); 스트레스를 받다 and 화가 나다 are verbs and take 받아도, 나도.",
});

/* ------------------------------------------------ atePastMadeFood: any maker */

/* The same modifier clause, opened up from 'the food I made' to 'the food someone made'. The
maker is split the way jobIntroduction splits its subject, so the English can read 'I made' or
'my mom made' without an 'I is' or a 'the friend'. */
const modifier = getPattern("atePastMadeFood");
const oldModifierSlots = new Map(modifier.slots.map((item) => [item.id, item]));

modifier.koreanTemplate = "{maker_self}{particle_self}{maker_other}{particle_other} {madeVerb} {food}{objParticle} {mainVerb}";
modifier.englishTemplate = "I {mainVerb} the {food} {my_lit} {maker_self}{maker_other} {madeVerb}(ed)";
modifier.englishTemplatesByVariant = {
    "tense:present": "I {mainVerb} the {food} {my_lit} {maker_self}{maker_other} {madeVerb}(ed)",
    "tense:past": "I {mainVerb}(ed) the {food} {my_lit} {maker_self}{maker_other} {madeVerb}(ed)",
    "tense:future": "I will {mainVerb} the {food} {my_lit} {maker_self}{maker_other} {madeVerb}(ed)",
};
modifier.slots = [
    slot({
        id: "maker_self",
        category: "Person",
        role: "Subject",
        isRequired: false,
        chanceToInclude: 0.5,
        allowedMorphemeIds: ["I_possessive", "I_possessive_honorific"],
        fallbackMorphemeId: "I_possessive",
        notes: "내 or 제, picked by the speechLevel roll. Optional: when it drops, maker_other takes over.",
    }),
    slot({
        id: "particle_self",
        category: "Particle",
        role: "ParticleMarker",
        allowedMorphemeIds: ["particle_subject"],
        linkedSlotId: "maker_self",
        fallbackMorphemeId: "particle_subject",
        alterationDefinitionIds: ["subjectParticle"],
        notes: "이/가, never 은/는: the maker is the subject of the modifier clause, not the sentence topic. 제 -> 제가, 내 -> 내가.",
    }),
    slot({
        id: "maker_other",
        category: "Person",
        role: "Subject",
        allowedTags: ["singular"],
        blockedTags: ["I", "job", "title", "honorable", "person_counter"],
        excludedBySlotId: "maker_self",
        fallbackMorphemeId: "friend",
        notes: "Friends and family. honorable is blocked because 할머니가 만든 needs 만드신; person_counter drops the generic 사람.",
    }),
    slot({
        id: "particle_other",
        category: "Particle",
        role: "ParticleMarker",
        allowedMorphemeIds: ["particle_subject"],
        linkedSlotId: "maker_other",
        fallbackMorphemeId: "particle_subject",
        alterationDefinitionIds: ["subjectParticle"],
        notes: "",
    }),
    slot({
        id: "my_lit",
        kind: "literal",
        requiresSlotId: "maker_other",
        literalEnglish: "my",
        notes: "English only. 'the gimbap my mom made' - Korean leaves the 'my' unsaid.",
    }),
    { ...oldModifierSlots.get("madeVerb"), differentFromSlotId: null },
    { ...oldModifierSlots.get("food"), differentFromSlotId: null },
    { ...oldModifierSlots.get("objParticle"), differentFromSlotId: null },
    slot({
        ...oldModifierSlots.get("eatVerb"),
        id: "mainVerb",
        allowedMorphemeIds: ["eatCasual", "verb_cognition_toLike"],
        notes: "먹다 or 좋아하다: 제가 만든 김밥을 먹었어요 / 친구가 만든 김밥을 좋아해요.",
    }),
];
modifier.notes = "Reaches attributivePast. 제가 만든 김밥을 먹었어요 / 엄마가 요리한 불고기를 좋아해요. A modifier is not the sentence predicate, so no ending ever follows it and madeVerb lists the definition alone - the tense roll lands on mainVerb.";

/* ------------------------------------------------ keep 내/제 out of topic subjects */

/* 내 and 제 carry the I tag, so every subject slot drawing on it could pick them and render
내는/제는. They are only right before 가 or a noun, and the two patterns that want them name them
by id, so every tag-based I slot blocks the possessive forms. */
let possessiveGuards = 0;
for (const pattern of patternsById.values()) {
    for (const item of pattern.slots) {
        if (item.category !== "Person" || !(item.allowedTags ?? []).includes("I")) continue;
        if (item.blockedTags.includes("possessive")) continue;
        item.blockedTags = [...item.blockedTags, "possessive"];
        possessiveGuards += 1;
    }
}

/* ------------------------------------------------ grammar-named ids */

/* Named for the grammar each drills, not for one sentence it can produce. The connector family
shares a clause- prefix so it sorts together. */
const RENAMES = {
    andTwoClause: "clauseAnd",
    butTwoClause: "clauseBut",
    reasonTwoClause: "clauseSo",
    ifTiredThenRest: "clauseIf",
    intentThenPractice: "clauseIfYouWantTo",
    evenIfTiredExercise: "clauseEvenIf",
    becauseTiredSleep: "clauseBecause",
    beforeSleepingClean: "clauseBefore",
    afterExercisingSleep: "clauseAfter",
    whenExercisingHappy: "clauseWhen",
    assoonasHomeSleep: "clauseAsSoonAs",
    whileCookingPlay: "clauseWhileSameSubject",
    whileICookedFriendPlayed: "clauseWhileOtherSubject",
    interruptedActivity: "clauseSwitchTo",
    sinceIStartedYears: "clauseTimeSince",
    realizedWhileDoing: "clauseKeptDoing",
    atePastMadeFood: "modifierPastVerb",
};

const renameText = (text) =>
    Object.entries(RENAMES).reduce(
        (result, [oldId, newId]) => result.replaceAll(oldId, newId),
        text
    );

const renamed = new Map();
for (const [id, pattern] of patternsById) {
    const newId = RENAMES[id] ?? id;
    pattern.id = newId;
    pattern.notes = renameText(pattern.notes ?? "");
    for (const item of pattern.slots) {
        item.notes = renameText(item.notes ?? "");
        item.differentFromSlotId ??= null;
    }
    renamed.set(newId, pattern);
}

/* ------------------------------------------------ nuance notes */

const noteRows = readFileSync("pattern-nuance-notes.md", "utf8")
    .split("\n")
    .filter((line) => line.startsWith("| ") && !line.startsWith("| Pattern") && !line.startsWith("|---"))
    .map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()));

const notedPatternIds = new Set();
for (const [patternId, slotId, note] of noteRows) {
    const item = renamed.get(patternId)?.slots.find((candidate) => candidate.id === slotId);
    if (item === undefined) {
        throw new Error(`Note row names ${patternId}.${slotId}, which does not exist`);
    }
    item.learnerNote = note;
    notedPatternIds.add(patternId);
}

const unnoted = [...renamed.keys()].filter((id) => !notedPatternIds.has(id));
if (unnoted.length > 0 || noteRows.length !== renamed.size) {
    throw new Error(`Note coverage mismatch: ${noteRows.length} notes, ${renamed.size} patterns, missing ${unnoted.join(", ")}`);
}

/* ------------------------------------------------ write */

writeFileSync("nuance-patterns.json", `${JSON.stringify({
    learnkrEngineTransfer: 1,
    exportedAt: new Date().toISOString(),
    sections: ["patterns", "morphemes"],
    patterns: [...renamed.values()],
    morphemes: [jeMorpheme, ...newVerbs],
}, null, 2)}\n`);

console.log(`Wrote nuance-patterns.json: ${renamed.size} patterns, ${noteRows.length} notes, ${1 + newVerbs.length} morphemes, ${possessiveGuards} subject slots guarded against 내는/제는.`);
