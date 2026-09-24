/* Builds grammar-fixes.json: every fix from the 2026-09-24 grammar run, where each pattern was
generated 600 times under all nine speechLevel x tense rolls and every conjugated form was read.

Source of truth is engine-config-live-2026-09-24.json, the export that run used. Each changed
record is that export's record with the fix applied, so nothing else about it moves.

What changes, and why:

  Grammar
  - Formal questions ended in 니다: 우산이 어디에 있습니다?. Three formal question endings
    (습니까 / 었습니까 / ㄹ 겁니까) replace the statement ones in whereIsObject and
    softenedRequest. feelingAskingStatement rolls its ? at 0.5, so its predicate is split into a
    statement slot and a question slot gated on that literal, the reported patterns' pos/neg trick.
  - Honorable subjects took plain verbs: 할머니는 극장에 가요. Blocked on the other-person slots of
    motionToPlace, feelingAskingStatement and jobIntroduction, as notThatJob already does.
  - 떠나다 + 에 (극장에 떠나요) in motionToPlace, askPermission, mustNotGoThere, and
    도착하다 + 으로 (집으로 도착해요) in headedTowardPlace.
  - 다고요 on verbs (스트레스를 받다고요) in reassertedFeeling, and 아/어 보이다 on verbs
    (스트레스를 받아 보여요) in looksLikeState: both now name their adjectives, like
    contextTrailFeeling.
  - reassertionNyagoYo never dropped ㄹ: 달냐고요 -> 다냐고요.
  - 읽다 with food: 친구가 비빔밥을 읽어 줬어요.
  - 다 보니까 with a future main clause: clauseKeptDoing takes 다 보면 on a future roll.
  - nearlyDidIt left 잘 뻔하다 bare on non-past rolls. Its endings are now past whatever the roll.

  Tense agreement
  - A guess stacked on a guess on future rolls (재미있을 것 같을 거예요, 운동하려고 할 거예요):
    seemsToBeOpinion, predictedOpinion, mightDoActivity, tentativePlan and softenedRequest keep
    the present ending on a future roll. hedgedOpinion puts the future inside the quote instead:
    재미있을 거라고 생각해요, not 재미있다고 생각할 거예요.
  - clauseBut and clauseBecause kept clause one present on past rolls. 았/었지만 and 았/었기 때문에
    now fire on a past roll.

  Register
  - polite_only patterns ignore the speech-level roll, so under a casual roll they paired 나 with
    a polite ending. 나 is tagged casual and their person slots block that tag.
  - offerToHelp: 제가 만들어 줄게요, the way an offer is said, instead of 저는.

  Lexicon
  - 베게 -> 베개, 의사선생님 -> 의사 선생님, and 부인 -> 아내 (부인 is someone else's wife).
  - 보조배터리 is counted with 개, not 대.
  - 따뜻하다 / 시원하다 lose the feeling tag: 저는 따뜻해요 reads as "I'm warm-hearted".
  - 사람 loses singular, so it stops being a sentence subject (사람은 운동해요).

  Naturalness
  - 요리하다 with a dish object (떡볶이를 요리해 주세요) is dropped from every food-object slot.
    It stays where it is intransitive (요리해요, 요리하면서).
  - Topic and opinion now agree (no more 분위기가 쉬워요): each topic carries one topicfit_* tag,
    each opinion the topicfit_* tags it suits, and the opinion slot links to the topic.
  - clauseWhileSameSubject pairs a background activity with a phone call or talking, instead of
    any two activities (씻으면서 산책해요).
  - 혹시 takes no comma; the other openers keep theirs.

IMPORT: the transfer merge skips ids that already exist, so every pattern, morpheme and
definition this file modifies has to be deleted first. The file's "deleteFirst" block lists them.
The new definitions need no deletion.

The five reported patterns that lose 요리하다 are read from reported-patterns.json, so build that
first when buildReportedPatterns.mjs changes.

Usage:
  node scripts/buildReportedPatterns.mjs
  node scripts/buildGrammarFixes.mjs
*/

import { readFileSync, writeFileSync } from "node:fs";

const live = JSON.parse(readFileSync("engine-config-live-2026-09-24.json", "utf8"));

const FIX_NOTE = "FIXED (2026-09-24 grammar run):";

/* ------------------------------------------------ record access */

const editedPatterns = new Map();
const editedMorphemes = new Map();
const editedDefinitions = new Map();

const findLive = (list, id, kind) => {
    const record = list.find((candidate) => candidate.id === id);
    if (record === undefined) {
        throw new Error(`No ${kind} ${id} in the live export`);
    }
    return record;
};

const pattern = (id) => {
    if (!editedPatterns.has(id)) {
        editedPatterns.set(id, structuredClone(findLive(live.patterns, id, "pattern")));
    }
    return editedPatterns.get(id);
};

const slot = (patternId, slotId) => {
    const found = pattern(patternId).slots.find((candidate) => candidate.id === slotId);
    if (found === undefined) {
        throw new Error(`No slot ${patternId}.${slotId}`);
    }
    return found;
};

const morpheme = (id) => {
    if (!editedMorphemes.has(id)) {
        editedMorphemes.set(id, structuredClone(findLive(live.morphemes, id, "morpheme")));
    }
    return editedMorphemes.get(id);
};

const liveDefinition = (id) => findLive(live.alterationDefinitions, id, "definition");

const newDefinitions = [];

/* New definitions can be derived from each other, so they are searched before the live ones. */
const anyDefinition = (id) =>
    newDefinitions.find((definition) => definition.id === id) ?? liveDefinition(id);

const note = (patternId, text) => {
    const target = pattern(patternId);
    target.notes = target.notes === "" ? `${FIX_NOTE} ${text}` : `${target.notes} ${FIX_NOTE} ${text}`;
};

/* ------------------------------------------------ slot edits */

const block = (patternId, slotId, ...tags) => {
    const target = slot(patternId, slotId);
    for (const tag of tags) {
        if (!target.blockedTags.includes(tag)) {
            target.blockedTags.push(tag);
        }
    }
};

/* Drops ids from a slot's pool along with any learner note written for them. */
const dropMorphemes = (patternId, slotId, ...morphemeIds) => {
    const target = slot(patternId, slotId);
    const before = target.allowedMorphemeIds.length;
    target.allowedMorphemeIds = target.allowedMorphemeIds.filter((id) => !morphemeIds.includes(id));
    if (target.allowedMorphemeIds.length === before) {
        throw new Error(`${patternId}.${slotId} lists none of ${morphemeIds.join(", ")}`);
    }
    for (const id of morphemeIds) {
        delete target.learnerNotesByMorphemeId?.[id];
    }
    if (morphemeIds.includes(target.fallbackMorphemeId)) {
        target.fallbackMorphemeId = target.allowedMorphemeIds[0];
    }
};

/* Swaps definitions in place, so the slot's order - which decides who wins an unrolled group -
is kept. */
const swapDefinitions = (patternId, slotId, swaps) => {
    const target = slot(patternId, slotId);
    for (const [from, to] of Object.entries(swaps)) {
        const index = target.alterationDefinitionIds.indexOf(from);
        if (index === -1) {
            throw new Error(`${patternId}.${slotId} does not list ${from}`);
        }
        target.alterationDefinitionIds[index] = to;
    }
};

const setDefinitions = (patternId, slotId, definitionIds) => {
    slot(patternId, slotId).alterationDefinitionIds = [...definitionIds];
};

const setPool = (patternId, slotId, morphemeIds, fallbackMorphemeId = morphemeIds[0]) => {
    const target = slot(patternId, slotId);
    target.allowedTags = [];
    target.blockedTags = [];
    target.allowedMorphemeIds = [...morphemeIds];
    target.fallbackMorphemeId = fallbackMorphemeId;
    for (const id of Object.keys(target.learnerNotesByMorphemeId ?? {})) {
        if (!morphemeIds.includes(id)) {
            delete target.learnerNotesByMorphemeId[id];
        }
    }
};

const FUTURE_TO_PRESENT = {
    casualFutureSelf: "casualPresentForFuture",
    politeFutureSelf: "politePresentForFuture",
    formalFuture: "formalPresentForFuture",
};

const FORMAL_TO_QUESTION = {
    formalPresent: "formalPresentQuestion",
    formalPast: "formalPastQuestion",
    formalFuture: "formalFutureQuestion",
};

/* ------------------------------------------------ new definitions */

/* A copy of a live definition under a new id, with every appended string and every rule note
passed through retext so the examples stay true. */
const derive = (sourceId, fields, retext = (text) => text) => {
    const source = anyDefinition(sourceId);
    return {
        ...structuredClone(source),
        ...fields,
        rules: source.rules.map((rule) => ({
            ...structuredClone(rule),
            notes: retext(rule.notes ?? ""),
            operations: rule.operations.map((operation) =>
                operation.type === "append"
                    ? { ...operation, value: retext(operation.value) }
                    : { ...operation }
            ),
        })),
    };
};

const add = (definition) => {
    if (live.alterationDefinitions.some((existing) => existing.id === definition.id)) {
        throw new Error(`${definition.id} already exists live; it would be skipped on import`);
    }
    newDefinitions.push(definition);
};

/* Formal questions. 니다 -> 니까 is the whole difference, in every branch. */
const toQuestion = (text) => text.replace(/니다/g, "니까");

add(derive("formalPresent", {
    id: "formalPresentQuestion",
    label: "Formal Present Question",
    korean: "ㅂ/습니까",
    notes: "formalPresent asked: 있습니다 -> 있습니까?, 갑니다 -> 갑니까?. A formal question cannot end in 니다, so a slot that ends in ? lists these three instead of the statement endings.",
}, toQuestion));

add(derive("formalPast", {
    id: "formalPastQuestion",
    label: "Formal Past Question",
    korean: "았/었습니까",
    notes: "formalPast asked: 있었습니다 -> 있었습니까?.",
}, toQuestion));

add(derive("formalFuture", {
    id: "formalFutureQuestion",
    label: "Formal Future Question",
    korean: "(으)ㄹ 겁니까",
    notes: "formalFuture asked: 있을 겁니다 -> 있을 겁니까?.",
}, toQuestion));

/* Present endings that answer a future roll. For patterns whose construction already looks
ahead (것 같다, 수도 있다, 려고 하다), a future ending stacks a second guess on the first:
재미있을 것 같을 거예요. Listing these in place of the future endings keeps the sentence present. */
const presentForFuture = (sourceId, id, label, speechLevel, extra) => add(derive(sourceId, {
    id,
    label,
    variants: { speechLevel, tense: "future" },
    notes: `${sourceId}'s rules on a future roll. For patterns that already point at the future, where a future ending would stack: 재미있을 것 같을 거예요 -> 재미있을 것 같아요.${extra}`,
}));

presentForFuture("casualPresent", "casualPresentForFuture", "Casual Present (future roll)", "casual", "");
presentForFuture("politePresent", "politePresentForFuture", "Polite Present (future roll)", "polite", "");
presentForFuture("formalPresent", "formalPresentForFuture", "Formal Present (future roll)", "formal", "");
presentForFuture("formalPresentQuestion", "formalPresentQuestionForFuture", "Formal Present Question (future roll)", "formal", " The question form, for softenedRequest.");

/* Past endings keyed on speech level alone, so they fire whatever tense was rolled. */
const pastAnyTense = (sourceId, id, label, speechLevel) => add(derive(sourceId, {
    id,
    label,
    variants: { speechLevel },
    notes: `${sourceId}'s rules, keyed on speech level only so a present or future roll still gets the past. For constructions that are past by nature: 잘 뻔했어요, never 잘 뻔해요.`,
}));

pastAnyTense("casualPast", "casualPastAnyTense", "Casual Past (any tense roll)", "casual");
pastAnyTense("politePast", "politePastAnyTense", "Polite Past (any tense roll)", "polite");
pastAnyTense("formalPast", "formalPastAnyTense", "Formal Past (any tense roll)", "formal");

/* I think that... with the tense inside the quote. 생각하다 itself takes the present on a future
roll, so 재미있을 거라고 생각해요 means "I think it will be fun", where 재미있다고 생각할 거예요
meant "I will think it's fun". */
const THINK = liveDefinition("thinkStatement");

add(derive("thinkStatement", {
    id: "thinkStatementPresent",
    label: "I Think That (present roll)",
    variants: { construction: "opinion", tense: "present" },
    notes: "thinkStatement on a present roll: 재미있다고 생각해요.",
}));

add(derive("thinkStatement", {
    id: "thinkStatementPast",
    label: "I Think That (past roll)",
    variants: { construction: "opinion", tense: "past" },
    notes: "thinkStatement on a past roll. Korean does not backshift, so the quote stays present: 재미있다고 생각했어요, \"I thought it was fun\".",
}));

add(derive("quotedFutureMarker", {
    id: "thinkStatementFuture",
    label: "I Think That (future roll)",
    korean: "(으)ㄹ 거라고 생각하다",
    variants: { construction: "opinion", tense: "future" },
    kind: THINK.kind,
    canChangeHostWord: THINK.canChangeHostWord,
    notes: "thinkStatement on a future roll: the future goes inside the quote and 생각하다 is closed by a present ending listed for the future roll, giving 재미있을 거라고 생각해요.",
}, (text) => text.replace(/거라고(?! 생각)/g, "거라고 생각하다")));

/* Connectors that carry the tense of the clause they close. The present and future copies are
identical; the engine has no "not past" key, so a tense-keyed connector needs one per value. */
const tensedConnector = (baseId, labelBase, connector) => {
    const base = liveDefinition(baseId);
    add({
        ...structuredClone(base),
        id: `${baseId}Present`,
        label: `${labelBase} (present roll)`,
        variants: { tense: "present" },
        notes: `${baseId} on a present roll: 피곤하${connector}.`,
    });
    add(derive("formalPast", {
        id: `${baseId}Past`,
        label: `${labelBase} (past roll)`,
        korean: `았/었${connector}`,
        variants: { tense: "past" },
        kind: base.kind,
        canChangeHostWord: base.canChangeHostWord,
        notes: `${baseId} on a past roll: 피곤했${connector}. The 았/었 branches are formalPast's, so the irregulars come with them.`,
    }, (text) => text.replace(/습니다/g, connector)));
    add({
        ...structuredClone(base),
        id: `${baseId}Future`,
        label: `${labelBase} (future roll)`,
        variants: { tense: "future" },
        notes: `${baseId} on a future roll. The first clause stays present - 피곤하${connector} 운동할 거예요 - because the state holds now.`,
    });
};

tensedConnector("conjunctionBut", "but", "지만");
tensedConnector("reasonGiTtaemune", "Because", "기 때문에");

/* 다 보니까 reports a realization already made, so it cannot lead into a future clause. The
future is 다 보면: "if you keep at it, you will find...". */
{
    const base = liveDefinition("whileDoingRealization");
    add({
        ...structuredClone(base),
        id: "whileDoingRealizationPresent",
        label: "Realization While Doing (present roll)",
        variants: { tense: "present" },
        notes: "whileDoingRealization on a present roll: 운동하다 보니까 재미있어요.",
    });
    add({
        ...structuredClone(base),
        id: "whileDoingRealizationPast",
        label: "Realization While Doing (past roll)",
        variants: { tense: "past" },
        notes: "whileDoingRealization on a past roll: 운동하다 보니까 재미있었어요.",
    });
    add({
        ...structuredClone(base),
        id: "keepDoingConditionalFuture",
        label: "If You Keep Doing (future roll)",
        korean: "다 보면",
        variants: { tense: "future" },
        notes: "The future partner of whileDoingRealization: 다 보니까 reports a realization already made, so a future main clause takes 다 보면 instead. 운동하다 보면 재미있을 거예요.",
        rules: base.rules.map((rule) => ({
            ...structuredClone(rule),
            notes: "운동하다 -> 운동하다 보면",
            operations: rule.operations.map((operation) =>
                operation.type === "append" ? { ...operation, value: "다 보면" } : { ...operation }
            ),
        })),
    });
}

/* A comma after a discourse marker, except after 혹시, which runs straight into its question. */
add({
    id: "discourseMarkerComma",
    label: "Discourse Marker Comma",
    korean: ",",
    kind: "custom",
    canChangeHostWord: false,
    notes: "Adds the comma after an opener: 실례지만, 우산 있어요? / 음, 우산 있어요?. 혹시 takes none: 혹시 우산 있어요?.",
    rules: [
        {
            id: "no-comma-after-hoksi",
            priority: 10,
            notes: "혹시 -> 혹시",
            conditions: [
                { type: "categoryIs", target: "currentSlot", values: ["Interjection"] },
                { type: "baseEndsWith", target: "currentSlot", values: ["혹시"] },
            ],
            operations: [{ type: "append", target: "currentSlot", value: "" }],
        },
        {
            id: "default",
            priority: 100,
            notes: "실례지만 -> 실례지만,",
            conditions: [{ type: "categoryIs", target: "currentSlot", values: ["Interjection"] }],
            operations: [{ type: "append", target: "currentSlot", value: "," }],
        },
    ],
});

/* ------------------------------------------------ modified definition */

/* 달다 -> 다냐고요, copied from quotedQuestionMarker's ㄹ rule. */
editedDefinitions.set("reassertionNyagoYo", (() => {
    const definition = structuredClone(liveDefinition("reassertionNyagoYo"));
    definition.rules.unshift({
        id: "rieul-batchim",
        priority: 10,
        notes: "달다 -> 다냐고요. ㄹ drops before 냐, as it does in quotedQuestionMarker.",
        conditions: [
            { type: "categoryIs", target: "currentSlot", values: ["Action", "DescriptiveState"] },
            { type: "finalBatchimIs", target: "currentSlot", values: ["ㄹ"] },
        ],
        operations: [
            { type: "removeEnding", target: "currentSlot", value: "다" },
            { type: "removeFinalBatchim", target: "currentSlot", value: "ㄹ" },
            { type: "append", target: "currentSlot", value: "냐고요" },
        ],
    });
    definition.notes = `${definition.notes ?? ""} ${FIX_NOTE} added the ㄹ rule; 달다 gave 달냐고요.`.trim();
    return definition;
})());

/* ------------------------------------------------ patterns: formal questions */

swapDefinitions("whereIsObject", "exists_verb", FORMAL_TO_QUESTION);
note("whereIsObject", "the formal endings are the question forms, 있습니까? rather than 있습니다?.");

/* softenedRequest: formal questions, present on a future roll (혹시 우산이 있을 거예요? was a
prediction, not a request), and the comma moves into the opener. */
swapDefinitions("softenedRequest", "existVerb", {
    formalPresent: "formalPresentQuestion",
    formalPast: "formalPastQuestion",
    casualFutureSelf: "casualPresentForFuture",
    politeFutureSelf: "politePresentForFuture",
    formalFuture: "formalPresentQuestionForFuture",
});
pattern("softenedRequest").koreanTemplate = "{opener} {object}{subjParticle} {existVerb}?";
pattern("softenedRequest").englishTemplatesByVariant["tense:future"] = "{opener}, do you have (a) {object}?";
slot("softenedRequest", "opener").alterationDefinitionIds = ["discourseMarkerComma"];
note("softenedRequest", "formal endings are the question forms (있습니까?); a future roll keeps the present, since 있을 거예요? predicts rather than asks; the comma comes from discourseMarkerComma so 혹시 goes without one.");

/* feelingAskingStatement: the ? decides the formal ending, so the predicate is two slots gated
on it. The ? literal moves to the front of the slot list so both can read it. */
{
    const target = pattern("feelingAskingStatement");
    const questionMark = slot("feelingAskingStatement", "questionmark_literal");
    const statement = slot("feelingAskingStatement", "feeling");
    const question = {
        ...structuredClone(statement),
        id: "feeling_question",
        excludedBySlotId: null,
        requiresSlotId: "questionmark_literal",
        notes: "The question half of the predicate: same pool, with formal question endings.",
    };
    question.alterationDefinitionIds = question.alterationDefinitionIds.map((id) => FORMAL_TO_QUESTION[id] ?? id);
    statement.excludedBySlotId = "questionmark_literal";
    statement.notes = "The statement half of the predicate, standing down when the ? rolls in.";

    const others = target.slots.filter((candidate) => !["questionmark_literal", "feeling"].includes(candidate.id));
    target.slots = [questionMark, statement, question, ...others];

    const both = (text) => text.replaceAll("{feeling}", "{feeling}{feeling_question}");
    target.koreanTemplate = both(target.koreanTemplate);
    target.englishTemplate = both(target.englishTemplate);
    for (const key of Object.keys(target.englishTemplatesByVariant)) {
        target.englishTemplatesByVariant[key] = both(target.englishTemplatesByVariant[key]);
    }
}
block("feelingAskingStatement", "person", "honorable", "title");
note("feelingAskingStatement", "the predicate is split into feeling (statement) and feeling_question (requires the ?), because only the ? can tell 피곤합니다 from 피곤합니까?. honorable and title are blocked on person: 선생님은 피곤해요? needs 피곤하세요?.");

/* ------------------------------------------------ patterns: honorable subjects */

block("motionToPlace", "person_other", "honorable", "title");
block("jobIntroduction", "person_other", "honorable");
note("jobIntroduction", "honorable blocked on person_other, as notThatJob does: 어머니는 의사예요 needs 의사세요.");

/* ------------------------------------------------ patterns: motion verbs */

block("motionToPlace", "motion_verb", "verb_motion_departure");
note("motionToPlace", "honorable and title blocked on person_other (할머니는 극장에 가요 needs 가세요); verb_motion_departure blocked, since 떠나다 takes 으로 or 을, not 에.");

block("askPermission", "motion", "verb_motion_departure");
note("askPermission", "verb_motion_departure blocked: 집에 떠나도 돼요 needs 으로.");

block("mustNotGoThere", "motion", "verb_motion_departure");
note("mustNotGoThere", "verb_motion_departure blocked: 떠나다 takes 으로 or 을, not 에.");

block("headedTowardPlace", "motion", "verb_motion_endpoint");
note("headedTowardPlace", "verb_motion_endpoint blocked: 도착하다 takes 에 (집에 도착해요), never 으로.");

/* ------------------------------------------------ patterns: adjective-only endings */

const FEELING_ADJECTIVES = ["feelTired", "feelBored", "feelHappy", "feelLonely", "feelJoyful", "feelShy", "feelCurious"];

setPool("reassertedFeeling", "state", [...FEELING_ADJECTIVES, "feelSoSo", "weatherCold", "weatherHot"], "feelTired");
slot("reassertedFeeling", "state").notes = "Named adjectives, not the feeling tag: 다고요 is the adjective form, and 스트레스를 받다, 화가 나다 and 헷갈리다 are verbs (받는다고요). Same list as contextTrailFeeling plus 춥다 and 덥다.";
note("reassertedFeeling", "the state pool names adjectives; the feeling tag let in verbs, giving 스트레스를 받다고요.");

setPool("looksLikeState", "state", [...FEELING_ADJECTIVES, "weatherCold", "weatherHot"], "feelTired");
slot("looksLikeState", "state").notes = "Named adjectives: 아/어 보이다 attaches to adjectives, so the verbs wearing the feeling tag are out (스트레스를 받아 보여요), and so is 그저 그렇다 (그저 그래 보여요).";
note("looksLikeState", "the state pool names adjectives; 아/어 보이다 on 스트레스를 받다, 헷갈리다 and 그저 그렇다 sounded off.");

/* ------------------------------------------------ patterns: tense */

setDefinitions("nearlyDidIt", "activity", ["almostEulPponhada", "politePastAnyTense", "casualPastAnyTense", "formalPastAnyTense"]);
pattern("nearlyDidIt").notes = "Reaches almostEulPponhada. 뻔하다 is past by nature, so the endings are the AnyTense past set, keyed on speech level alone: every roll gives 잘 뻔했어요, and a present or future roll no longer leaves 잘 뻔하다 bare. Still tagged past_only so tense drills skip it; that tag is now optional. " + `${FIX_NOTE} endings swapped for the AnyTense set.`;
slot("nearlyDidIt", "activity").notes = "The AnyTense past endings fire on any tense roll; politePastAnyTense is listed first for the no-profile path.";

for (const patternId of ["seemsToBeOpinion", "predictedOpinion", "mightDoActivity", "tentativePlan"]) {
    const slotId = patternId.endsWith("Opinion") ? "opinion" : "activity";
    swapDefinitions(patternId, slotId, FUTURE_TO_PRESENT);
}
pattern("seemsToBeOpinion").englishTemplatesByVariant["tense:future"] = "{topic} seems to be {opinion}";
pattern("tentativePlan").englishTemplatesByVariant["tense:future"] = "{person} plan to {activity}";
note("seemsToBeOpinion", "a future roll keeps the present ending: 재미있는 것 같을 거예요 stacked two guesses.");
note("predictedOpinion", "a future roll keeps the present ending: (으)ㄹ 것 같다 already looks ahead, and 재미있을 것 같을 거예요 stacked two guesses.");
note("mightDoActivity", "a future roll keeps the present ending: 운동할 수도 있을 거예요 stacked two guesses.");
note("tentativePlan", "a future roll keeps the present ending: 운동하려고 할 거예요 is not something people say.");

setDefinitions("hedgedOpinion", "opinion", [
    "thinkStatementPresent", "thinkStatementPast", "thinkStatementFuture",
    "casualPresent", "politePresent", "formalPresent",
    "casualPast", "politePast", "formalPast",
    "casualPresentForFuture", "politePresentForFuture", "formalPresentForFuture",
]);
slot("hedgedOpinion", "opinion").notes = "thinkStatement split by tense so the future lands inside the quote: 재미있을 거라고 생각해요. predictionGuessBase is gone: it could only fire on a construction:guess roll, no profile rolls construction, and predictedOpinion drills it.";
note("hedgedOpinion", "a future roll said 재미있다고 생각할 거예요, \"I will think it's fun\". The quote now carries the tense: 재미있을 거라고 생각해요.");

setDefinitions("clauseBut", "state", ["conjunctionButPresent", "conjunctionButPast", "conjunctionButFuture"]);
slot("clauseBut", "state").notes = "Clause one. Carries the connector, which now follows the roll: 피곤하지만 / 피곤했지만. A future roll keeps it present (피곤하지만 운동할 거예요), since the state holds now.";
pattern("clauseBut").englishTemplatesByVariant["tense:future"] = "{person} am {state} but {person} will {result}";
note("clauseBut", "clause one takes 았/었지만 on a past roll; it stayed present (피곤하지만 운동했어요).");

setDefinitions("clauseBecause", "state", ["reasonGiTtaemunePresent", "reasonGiTtaemunePast", "reasonGiTtaemuneFuture"]);
slot("clauseBecause", "state").notes = "Clause one. 기 때문에 now follows the roll: 피곤하기 때문에 / 피곤했기 때문에. A future roll keeps it present, since the reason holds now.";
note("clauseBecause", "clause one takes 았/었기 때문에 on a past roll.");

setDefinitions("clauseKeptDoing", "act1", ["whileDoingRealizationPresent", "whileDoingRealizationPast", "keepDoingConditionalFuture"]);
{
    const state = slot("clauseKeptDoing", "state");
    setPool("clauseKeptDoing", "state", ["opinion_interesting", "opinion_easy", "opinion_difficult", "opinion_good"], "opinion_interesting");
    state.notes = `${state.notes} Named opinions: 중요하다 is out, since doing something more does not make it important (공부하다 보니까 중요해요).`;
}
slot("clauseKeptDoing", "act1").notes = "Clause one. 다 보니까 on present and past rolls, 다 보면 on a future roll: 요리하다 보니까 재미있을 거예요 mixed a realization with a prediction.";
note("clauseKeptDoing", "a future roll takes 다 보면; 다 보니까 cannot lead into a future clause. 중요하다 left the state pool.");

/* ------------------------------------------------ patterns: food verbs */

dropMorphemes("favourFromSomeone", "verb", "verb_toRead", "verb_toCook");
note("favourFromSomeone", "읽다 and 요리하다 dropped from verb: 비빔밥을 읽어 줬어요, and 요리하다 does not take a dish.");

/* 요리하다 takes no dish object: 떡볶이를 요리해 주세요 reads as a translation. */
const DISH_OBJECT_SLOTS = [
    ["shallWeEat", "verb"],
    ["politeFavourRequest", "verb"],
    ["offerToHelp", "verb"],
    ["tryTheFood", "verb"],
    ["haveTriedFood", "verb"],
    ["thirdPersonWant", "verb"],
    ["modifierPastVerb", "madeVerb"],
];
for (const [patternId, slotId] of DISH_OBJECT_SLOTS) {
    dropMorphemes(patternId, slotId, "verb_toCook");
}
for (const patternId of new Set(DISH_OBJECT_SLOTS.map(([patternId]) => patternId))) {
    note(patternId, "요리하다 dropped from the verb pool: it does not take a dish as its object (떡볶이를 만들어요, not 요리해요).");
}
/* The reported patterns are generated by buildReportedPatterns.mjs, which now leaves 요리하다
out of its food-verb pools. They are taken from its output rather than edited here, so a rebuild
of either file gives the same records. */
const REPORTED_DISH_PATTERNS = ["reportedCommand", "reportedSuggestion", "requestRelayed", "reportedNOTCommand", "reportedNOTSuggestion"];
{
    const reported = JSON.parse(readFileSync("reported-patterns.json", "utf8"));
    for (const patternId of REPORTED_DISH_PATTERNS) {
        const rebuilt = findLive(reported.patterns, patternId, "reported pattern");
        if (JSON.stringify(rebuilt).includes("verb_toCook")) {
            throw new Error(`${patternId} in reported-patterns.json still lists verb_toCook; run node scripts/buildReportedPatterns.mjs`);
        }
        editedPatterns.set(patternId, structuredClone(rebuilt));
    }
}

slot("shallWeEat", "verb").notes = "Two verbs, two rule branches: 먹다 batchim -> 먹을까요, 만들다 ㄹ -> 만들까요.";
slot("politeFavourRequest", "verb").notes = "만들다 only: 먹어 주세요 asks someone to eat on your behalf, and 요리하다 does not take a dish.";
slot("modifierPastVerb", "madeVerb").notes = "만든 김밥. Action only: on an adjective, (으)ㄴ is the PRESENT attributive, so a past-tense modifier needs a verb.";
{
    const target = pattern("modifierPastVerb");
    const fixed = target.notes.replace("엄마가 요리한 불고기를 좋아해요", "엄마가 만든 불고기를 좋아해요");
    if (fixed === target.notes) {
        throw new Error("modifierPastVerb notes no longer mention 요리한 불고기");
    }
    target.notes = fixed;
}

{
    const target = slot("wantToEat", "foodVerb");
    target.allowedMorphemeIds = target.allowedMorphemeIds.map((id) => (id === "verb_toCook" ? "verb_toMake" : id));
    delete target.learnerNotesByMorphemeId?.verb_toCook;
}
note("wantToEat", "요리하다 swapped for 만들다: 김밥을 만들고 싶어요, not 요리하고 싶어요.");

/* ------------------------------------------------ patterns: register */

/* 나 is tagged casual below. These person slots sit on polite_only patterns, whose endings
ignore the roll. Where 저 is the only other choice, a casual roll leaves nothing, so the slot
becomes optional at 100%: the subject drops (피곤한데요) rather than the sentence reporting
itself incomplete. */
const POLITE_ONLY_PERSON_SLOTS = [
    "contextTrailFeeling", "contextTrailJob", "insistedFeeling", "explainedFeeling",
    "reassertedFeeling", "reassertedJob", "decidedToDo",
];
const DROP_SUBJECT_NOTE = "Optional at 100%: 저 is the only speaker that fits a polite ending, so under a casual roll the subject drops instead of the pattern coming out incomplete.";
const makeDroppable = (patternId) => {
    const person = slot(patternId, "person");
    person.isRequired = false;
    person.chanceToInclude = 1;
    person.notes = person.notes === "" ? DROP_SUBJECT_NOTE : `${person.notes} ${DROP_SUBJECT_NOTE}`;
};
for (const patternId of POLITE_ONLY_PERSON_SLOTS) {
    if (!pattern(patternId).tags.includes("polite_only")) {
        throw new Error(`${patternId} is not polite_only`);
    }
    block(patternId, "person", "casual");
    const onlySpeaker = slot(patternId, "person").allowedTags.includes("I");
    if (onlySpeaker) {
        makeDroppable(patternId);
    }
    note(patternId, onlySpeaker
        ? "casual blocked on person and the slot made optional at 100%: the ending is always polite, so 나 cannot be the subject, and a casual roll drops it."
        : "casual blocked on person: the ending is always polite, so 나 cannot be the subject.");
}

/* An offer is said with 제가: the speaker is the new information, not the topic. */
{
    const person = slot("offerToHelp", "person");
    person.allowedTags = [];
    person.blockedTags = [];
    person.allowedMorphemeIds = ["I_possessive_honorific"];
    person.fallbackMorphemeId = "I_possessive_honorific";
    person.notes = "제, so the particle makes 제가: an offer names the speaker as the one who will do it. Always polite, like the ending.";
    makeDroppable("offerToHelp");
    const particle = slot("offerToHelp", "personParticle");
    particle.allowedMorphemeIds = ["particle_subject"];
    particle.fallbackMorphemeId = "particle_subject";
    particle.alterationDefinitionIds = ["subjectParticle"];
    particle.notes = "이/가, giving 제가.";
}
note("offerToHelp", "the subject is 제가 (제가 만들어 줄게요), the way an offer is made, rather than 저는.");

/* ------------------------------------------------ patterns: pairings */

setPool("clauseWhileSameSubject", "act1",
    ["verb_toCook", "verb_toClean", "verb_toExercise", "verb_toStroll", "verb_toWork", "verb_toStudy", "verb_toRest"],
    "verb_toCook");
slot("clauseWhileSameSubject", "act1").notes = "Clause one: something that takes a while and leaves you free to talk.";
setPool("clauseWhileSameSubject", "act2", ["verb_toCall", "speakCasual"], "speakCasual");
slot("clauseWhileSameSubject", "act2").notes = "Clause two: talking or a phone call, the things people actually do while doing something else. Any two activities gave 씻으면서 산책해요.";
note("clauseWhileSameSubject", "clause one is a background activity and clause two is talking or a phone call.");

/* Topic and opinion agree through topicfit_* tags. Both sides carry no other tags in common
(conversation_topic/intangible against opinion and the irregular tags), which is what makes an
intersection over full tag lists safe here. */
const TOPIC_FIT = {
    topic_work: "topicfit_skill",
    topic_studying: "topicfit_skill",
    topic_cooking: "topicfit_skill",
    topic_drama: "topicfit_media",
    topic_film: "topicfit_media",
    topic_variety: "topicfit_media",
    topic_travel: "topicfit_media",
    topic_news: "topicfit_news",
    topic_love: "topicfit_love",
    topic_vibe: "topicfit_vibe",
    topic_mbti: "topicfit_mbti",
};
const OPINION_FIT = {
    opinion_good: ["topicfit_skill", "topicfit_media", "topicfit_love", "topicfit_vibe"],
    opinion_important: ["topicfit_skill", "topicfit_news", "topicfit_love", "topicfit_vibe", "topicfit_mbti"],
    opinion_easy: ["topicfit_skill"],
    opinion_difficult: ["topicfit_skill", "topicfit_love"],
    opinion_interesting: ["topicfit_skill", "topicfit_media", "topicfit_news", "topicfit_mbti"],
};
const TOPIC_FIT_TAGS = [...new Set(Object.values(TOPIC_FIT))];

const TOPIC_OPINION_PATTERNS = [
    "topicOpinion", "hedgedOpinion", "tagQuestion", "noticedOpinion", "reactionOpinion",
    "seemsToBeOpinion", "predictedOpinion", "realizedOpinion", "sharedKnowledgeOpinion",
];
for (const patternId of TOPIC_OPINION_PATTERNS) {
    const slotIds = pattern(patternId).slots.map((candidate) => candidate.id);
    if (slotIds.indexOf("topic") > slotIds.indexOf("opinion")) {
        throw new Error(`${patternId}: topic must resolve before opinion to be linked`);
    }
    const opinion = slot(patternId, "opinion");
    if (opinion.linkedSlotId !== null || opinion.allowedMorphemeIds.length > 0) {
        throw new Error(`${patternId}.opinion is already linked or pinned`);
    }
    opinion.linkedSlotId = "topic";
    note(patternId, "opinion links to topic through the topicfit_* tags, so the pairing makes sense (분위기가 좋아요, not 분위기가 쉬워요).");
}

{
    const degree = slot("degreeState", "degree");
    const fixed = degree.learnerNote.replace("스트레스를 좁/정말 받다", "스트레스를 좀/정말 받다");
    if (fixed === degree.learnerNote) {
        throw new Error("degreeState.degree learner note no longer has the 좁 typo");
    }
    degree.learnerNote = fixed;
}
note("degreeState", "learner note typo 좁 -> 좀.");

/* ------------------------------------------------ morphemes */

const retag = (id, { add: added = [], remove = [] }) => {
    const target = morpheme(id);
    for (const tag of remove) {
        if (!target.tags.includes(tag)) {
            throw new Error(`${id} has no tag ${tag}`);
        }
    }
    target.tags = [...target.tags.filter((tag) => !remove.includes(tag)), ...added.filter((tag) => !target.tags.includes(tag))].sort();
};

const rename = (id, from, to) => {
    const target = morpheme(id);
    if (target.korean !== from) {
        throw new Error(`${id} is ${target.korean}, expected ${from}`);
    }
    target.korean = to;
};

rename("pillow", "베게", "베개");
rename("myWife", "부인", "아내");
morpheme("myWife").notes = "Your own wife. 부인 is someone else's wife (yourWife is 부인분), so saying 제 부인 about your own sounds off.";
rename("job_doctor_honorific", "의사선생님", "의사 선생님");
retag("powerBank", { add: ["generic_object_counter"], remove: ["vehicles_machinery_electronics_counter"] });
retag("weatherWarm", { remove: ["feeling"] });
retag("weatherCool", { remove: ["feeling"] });
retag("person", { remove: ["singular"] });
morpheme("person").notes = "General person noun. Not singular: 사람 is counted (사람 세 명) but is not a sentence subject on its own (사람은 운동해요).";
retag("ICasual", { add: ["casual"] });

for (const [id, tag] of Object.entries(TOPIC_FIT)) {
    retag(id, { add: [tag] });
}
for (const [id, tags] of Object.entries(OPINION_FIT)) {
    retag(id, { add: tags });
}

/* ------------------------------------------------ write */

const patterns = [...editedPatterns.values()];
const morphemes = [...editedMorphemes.values()];
const alterationDefinitions = [...editedDefinitions.values(), ...newDefinitions];

const newTags = TOPIC_FIT_TAGS.filter((tag) => !live.configLists.tags.includes(tag));

writeFileSync("grammar-fixes.json", `${JSON.stringify({
    learnkrEngineTransfer: 1,
    exportedAt: new Date().toISOString(),
    sections: ["patterns", "morphemes", "alterationDefinitions", "configLists.tags"],
    deleteFirst: {
        patterns: patterns.map((record) => record.id).sort(),
        morphemes: morphemes.map((record) => record.id).sort(),
        alterationDefinitions: [...editedDefinitions.keys()].sort(),
    },
    patterns,
    morphemes,
    alterationDefinitions,
    configLists: { tags: newTags },
}, null, 2)}\n`);

console.log(`Wrote grammar-fixes.json: ${patterns.length} patterns, ${morphemes.length} morphemes, ${alterationDefinitions.length} alteration definitions (${newDefinitions.length} new), ${newTags.length} new tags.`);
