/* Builds coverage-patterns.json: one pattern per alteration definition the 44 live patterns
never reach.

Written as a generator rather than typed out by hand because the slot record has twenty fields
and only three or four differ between patterns. The interesting content is the spec table at the
bottom; everything above it is defaults.

Two engine facts drive every decision here, both established by probing the real EngineAlteration
rather than by reading the rules:

1. A definition claiming no variant group ALWAYS applies, and two of them on one slot both apply
   in listing order. A definition claiming groups only applies when the roll matches, and only
   the first per group key survives. So a slot that lists a base plus the nine speechLevel+tense
   endings gets the base and exactly one ending - but a slot listing two untagged bases gets
   both, stacked.

2. When a tagged ending is listed and the roll matches nothing, the slot renders the DICTIONARY
   form. That is what makes a tense-restricted construction dangerous: 겠 cannot take a past
   ending, so a slot listing 겠 plus present-only endings renders 먹겠다 on a past roll. Every
   such construction here is instead closed by an untagged complete ender, which ignores the roll
   entirely. almostEulPponhada is the one exception and is tagged past_only for it.

Usage:
  node scripts/buildCoveragePatterns.mjs
*/

import { writeFileSync } from "node:fs";

/* ---------------------------------------------------------------- endings */

const NINE = [
    "casualPresent", "politePresent", "formalPresent",
    "casualPast", "politePast", "formalPast",
    "casualFutureSelf", "politeFutureSelf", "formalFuture",
];

const PAST_THREE = ["politePast", "casualPast", "formalPast"];

/* 지 말다 closed by (으)세요 gives 마세요, the form a learner actually hears. */
const HONORIFIC_PRESENT = [
    "honorificPolitePresent", "honorificCasualPresent", "honorificFormalPresent",
];

const NEGATIVE_COPULA = [
    "copulaNegativeCasualPresent", "copulaNegativePolitePresent", "copulaNegativeFormalPresent",
    "copulaNegativeCasualPast", "copulaNegativePolitePast", "copulaNegativeFormalPast",
    "copulaNegativeCasualFuture", "copulaNegativePoliteFuture", "copulaNegativeFormalFuture",
];

/* Definitions whose rules have no branch for these, so a word carrying one comes out wrong.
Blocked at the slot rather than fixed in the rule, because the rules are not this file's to
change - see the report for the list. */
const BROKEN_IRREGULARS = ["digeut_irregular", "bieup_irregular", "hieut_irregular", "reu_irregular"];

/* ---------------------------------------------------------------- slots */

function slot(fields) {
    return {
        id: fields.id,
        kind: fields.kind ?? "morpheme",
        category: fields.category ?? "",
        role: fields.role ?? "",
        isRequired: fields.isRequired ?? true,
        chanceToInclude: fields.chanceToInclude ?? 1,
        allowedTags: fields.allowedTags ?? [],
        blockedTags: fields.blockedTags ?? [],
        allowedMorphemeIds: fields.allowedMorphemeIds ?? [],
        linkedSlotId: fields.linkedSlotId ?? null,
        requiresSlotId: fields.requiresSlotId ?? null,
        excludedBySlotId: fields.excludedBySlotId ?? null,
        fallbackMorphemeId: fields.fallbackMorphemeId ?? null,
        requiredNumberSystem: fields.requiredNumberSystem ?? null,
        minNumericValue: fields.minNumericValue ?? null,
        maxNumericValue: fields.maxNumericValue ?? null,
        alterationDefinitionIds: fields.alterationDefinitionIds ?? [],
        literalKorean: fields.literalKorean ?? "",
        literalEnglish: fields.literalEnglish ?? "",
        notes: fields.notes ?? "",
        learnerNote: fields.learnerNote ?? "",
        learnerNotesByMorphemeId: fields.learnerNotesByMorphemeId ?? {},
    };
}

function literal(id, korean, english = "") {
    return slot({ id, kind: "literal", literalKorean: korean, literalEnglish: english });
}

/* The subject shapes. 이/가 on 저 gives 저가, so a subject that can be 저 always takes 은/는. */

function subjectI(notes = "") {
    return slot({
        id: "person",
        category: "Person",
        role: "Subject",
        allowedTags: ["I"],
        fallbackMorphemeId: "IPolite",
        notes,
    });
}

function subjectAnyone(notes = "") {
    return slot({
        id: "person",
        category: "Person",
        role: "Subject",
        allowedTags: ["singular"],
        blockedTags: ["job", "title", "honorable"],
        fallbackMorphemeId: "IPolite",
        notes: notes || "honorable blocked so an honorific subject never takes a plain ending.",
    });
}

function subjectSomeoneElse(id = "person", notes = "") {
    return slot({
        id,
        category: "Person",
        role: "Subject",
        allowedTags: ["singular"],
        blockedTags: ["I", "job", "title", "honorable"],
        fallbackMorphemeId: "friend",
        notes: notes || "I blocked: this sentence reports or observes someone other than the speaker.",
    });
}

function topicMark(id, hostSlotId, notes = "") {
    return slot({
        id,
        category: "Particle",
        role: "ParticleMarker",
        allowedMorphemeIds: ["particle_topic"],
        linkedSlotId: hostSlotId,
        fallbackMorphemeId: "particle_topic",
        alterationDefinitionIds: ["topicParticle"],
        notes,
    });
}

function subjectMark(id, hostSlotId, notes = "") {
    return slot({
        id,
        category: "Particle",
        role: "ParticleMarker",
        allowedMorphemeIds: ["particle_subject"],
        linkedSlotId: hostSlotId,
        fallbackMorphemeId: "particle_subject",
        alterationDefinitionIds: ["subjectParticle"],
        notes,
    });
}

function objectMark(id, hostSlotId, notes = "") {
    return slot({
        id,
        category: "Particle",
        role: "ParticleMarker",
        allowedMorphemeIds: ["particle_object"],
        linkedSlotId: hostSlotId,
        fallbackMorphemeId: "particle_object",
        alterationDefinitionIds: ["objectParticle"],
        notes,
    });
}

function locationMark(id, hostSlotId, notes = "") {
    return slot({
        id,
        category: "Particle",
        role: "ParticleMarker",
        allowedMorphemeIds: ["particle_location"],
        linkedSlotId: hostSlotId,
        requiresSlotId: hostSlotId,
        fallbackMorphemeId: "particle_location",
        alterationDefinitionIds: ["locationParticle"],
        notes,
    });
}

/* Content pools reused across patterns. */

function foodSlot(id = "food", extra = {}) {
    return slot({
        id,
        category: "Food",
        role: "Object",
        allowedTags: ["eatable"],
        fallbackMorphemeId: "bibimbap",
        ...extra,
    });
}

function placeSlot(id = "place", extra = {}) {
    return slot({
        id,
        category: "LocationDirection",
        role: "Location",
        allowedTags: ["location"],
        fallbackMorphemeId: "location_town",
        ...extra,
    });
}

function topicSlot(id = "topic", extra = {}) {
    return slot({
        id,
        category: "Object",
        role: "Subject",
        allowedTags: ["conversation_topic"],
        fallbackMorphemeId: "topic_film",
        ...extra,
    });
}

/* 자다, 놀다, 청소하다, 운동하다, 요리하다 - the intransitives that stand alone. */
function standaloneAction(id, alterationDefinitionIds, extra = {}) {
    return slot({
        id,
        category: "Action",
        role: "PredicateAction",
        allowedTags: ["verb_intransitive"],
        blockedTags: ["verb_motion", "honorable", "verb_speech", ...BROKEN_IRREGULARS],
        fallbackMorphemeId: "verb_toExercise",
        alterationDefinitionIds,
        ...extra,
    });
}

function namedAction(id, ids, alterationDefinitionIds, extra = {}) {
    return slot({
        id,
        category: "Action",
        role: "PredicateAction",
        allowedMorphemeIds: ids,
        fallbackMorphemeId: ids[0],
        alterationDefinitionIds,
        ...extra,
    });
}

function stateSlot(id, tag, fallback, alterationDefinitionIds, extra = {}) {
    return slot({
        id,
        category: "DescriptiveState",
        role: "PredicateState",
        allowedTags: [tag],
        fallbackMorphemeId: fallback,
        alterationDefinitionIds,
        ...extra,
    });
}

/* ---------------------------------------------------------------- patterns */

function tensed(present, past, future) {
    return { "tense:present": present, "tense:past": past, "tense:future": future };
}

const patterns = [];

function add(spec) {
    patterns.push({
        id: spec.id,
        constructionType: spec.constructionType,
        koreanTemplate: spec.korean,
        englishTemplate: spec.english,
        englishTemplatesByVariant: spec.englishByTense ?? {},
        slots: spec.slots,
        isEnabled: true,
        tags: spec.tags ?? [],
        notes: spec.notes ?? "",
        naturalnessTags: spec.naturalnessTags ?? [],
    });
}

/* ============================================================ requests */

add({
    id: "politeFavourRequest",
    constructionType: "Request",
    korean: "{food}{objParticle} {verb}",
    english: "Please {verb} the {food}",
    tags: ["request"],
    notes: "Reaches politeRequestJuseyo. A complete polite ender - 주세요 already carries 요, so the slot lists it alone and the tense roll is inert.",
    slots: [
        foodSlot(),
        objectMark("objParticle", "food"),
        namedAction("verb", ["verb_toMake", "verb_toCook"], ["politeRequestJuseyo"], {
            notes: "만들다 and 요리하다 only: 먹어 주세요 asks someone to eat on your behalf, which is a different lesson.",
            learnerNote: "-아/어 주세요 is the everyday request. It is 주다 (to give) doing the work: you are asking for the action as a favour. Bare -(으)세요 (만드세요) is an instruction; -아/어 주세요 (만들어 주세요) is a request. Use the second one with strangers and in shops.",
        }),
    ],
});

add({
    id: "politeProhibition",
    constructionType: "Request",
    korean: "{food}{objParticle} {verb}",
    english: "Please do not {verb} the {food}",
    tags: ["request", "negation"],
    notes: "Reaches prohibitionBase, closed by politeRequestJuseyo rather than by a tense ending. 지 말다 cannot take past or future, so pairing it with the nine would render 먹지 말 거예요 on a future roll; two untagged definitions both fire in listing order and ignore the roll entirely.",
    slots: [
        foodSlot(),
        objectMark("objParticle", "food"),
        namedAction("verb", ["eatCasual", "verb_toMake"], ["prohibitionBase", "politeRequestJuseyo"], {
            notes: "Both definitions are untagged, so both apply, in this order: 먹다 -> 먹지 말다 -> 먹지 말아 주세요.",
            learnerNote: "-지 말다 is the negative command, and it only exists as a command - there is no past or future of it. 먹지 마세요 is the plain form you will hear most; 먹지 말아 주세요 is the same thing asked as a favour, which is softer. Note that 말다 is irregular before -(으)세요: 말 + 세요 loses the ㄹ and gives 마세요.",
        }),
    ],
});

add({
    id: "askPermission",
    constructionType: "Request",
    korean: "{place}{locationParticle} {motion}?",
    english: "Is it okay if I {motion} to the {place}?",
    tags: ["request", "permission"],
    notes: "Reaches permissionPolite. Complete polite ender, listed alone.",
    slots: [
        placeSlot(),
        locationMark("locationParticle", "place"),
        slot({
            id: "motion",
            category: "Action",
            role: "PredicateAction",
            allowedTags: ["verb_takes_destination"],
            blockedTags: ["honorable", ...BROKEN_IRREGULARS],
            fallbackMorphemeId: "verb_motion_toGo",
            alterationDefinitionIds: ["permissionPolite"],
            learnerNote: "-아/어도 돼요 asks for or grants permission. 도 is the same 'even' particle as in 아/어도 (even if), and 되다 here means 'it works out'. The answer you want is 네, 돼요. The refusal is -(으)면 안 돼요, which is the same 되다 with 안 in front.",
        }),
    ],
});

add({
    id: "offerToHelp",
    constructionType: "Request",
    korean: "{person}{personParticle} {food}{objParticle} {verb}",
    english: "{person} will {verb} the {food} for you",
    tags: ["request"],
    notes: "Reaches offerHelpPolite. Complete polite ender, listed alone.",
    slots: [
        subjectI("Only 저/나: 줄게요 commits the speaker to doing something."),
        topicMark("personParticle", "person"),
        foodSlot(),
        objectMark("objParticle", "food"),
        namedAction("verb", ["verb_toMake", "verb_toCook"], ["offerHelpPolite"], {
            learnerNote: "-아/어 줄게요 offers to do something for the listener. -(으)ㄹ게요 is the promise ending, so this is 'I'll do it, for you'. It only works with 저/나 as the subject - a promise is something only the speaker can make.",
        }),
    ],
});

add({
    id: "favourFromSomeone",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {food}{objParticle} {verb}",
    english: "{person} {verb}(s) the {food} for me",
    englishByTense: tensed(
        "{person} {verb}(s) the {food} for me",
        "{person} {verb}(ed) the {food} for me",
        "{person} will {verb} the {food} for me"
    ),
    notes: "Reaches doForSomeoneBase. Tense-complete: 주다 takes all nine endings correctly.",
    slots: [
        subjectSomeoneElse("person", "I blocked: the favour is done FOR the speaker, so someone else has to do it."),
        subjectMark("personParticle", "person", "The doer of a favour takes 이/가 rather than 은/는, and this slot can never be 저, so 저가 cannot happen."),
        foodSlot(),
        objectMark("objParticle", "food"),
        namedAction("verb", ["verb_toMake", "verb_toCook", "verb_toRead"], ["doForSomeoneBase", ...NINE], {
            learnerNote: "-아/어 주다 marks an action done for someone else's benefit. Korean uses it far more than English uses 'for me' - leaving it out of 만들었어요 makes the sentence about the making rather than about the kindness. When the person doing the favour is older or senior, the verb becomes 드리다 instead of 주다.",
        }),
    ],
});

add({
    id: "requestRelayed",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {food}{objParticle} {verb}",
    english: "{person} asks me to {verb} the {food}",
    englishByTense: tensed(
        "{person} asks me to {verb} the {food}",
        "{person} asked me to {verb} the {food}",
        "{person} will ask me to {verb} the {food}"
    ),
    tags: ["quotative"],
    notes: "Reaches quotedRequest. Ends in 하다, so the rolled ending conjugates that and all nine land.",
    slots: [
        subjectSomeoneElse(),
        topicMark("personParticle", "person"),
        foodSlot(),
        objectMark("objParticle", "food"),
        namedAction("verb", ["verb_toMake", "verb_toCook"], ["quotedRequest", ...NINE], {
            learnerNote: "-아/어 달라고 하다 reports a request. The 달라 is the quotative form of 주다: when you quote someone asking for a favour to be done FOR THEM, 주다 becomes 달다. If the favour is for a third party it stays 주라고 하다. This 달/주 split is the hardest part of reported requests.",
        }),
    ],
});

/* ============================================================ ability */

add({
    id: "cannotDoActivity",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {activity}",
    english: "{person} cannot {activity}",
    englishByTense: tensed(
        "{person} cannot {activity}",
        "{person} could not {activity}",
        "{person} will not be able to {activity}"
    ),
    tags: ["construction_ability", "negation"],
    notes: "Reaches cannotDoBase. construction:ability, so it is the only definition in that bucket here - canDoActivity lists canDoBase and the two never meet.",
    slots: [
        subjectAnyone(),
        topicMark("personParticle", "person"),
        standaloneAction("activity", ["cannotDoBase", ...NINE], {
            learnerNote: "-(으)ㄹ 수 없다 is the plain negative of -(으)ㄹ 수 있다: 수 is a bound noun meaning 'way' or 'means', so this literally says 'there is no way to'. In speech 못 + verb is far more common; 수 없다 sounds more written and more absolute.",
        }),
    ],
});

add({
    id: "mightDoActivity",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {activity}",
    english: "{person} might {activity}",
    englishByTense: tensed(
        "{person} might {activity}",
        "{person} might have {activity}(ed)",
        "{person} might {activity}"
    ),
    tags: ["construction_ability"],
    notes: "Reaches possibleMightBase. Shares the construction:ability key with cannotDoBase, so the two need separate patterns - only the first in a slot can fire.",
    slots: [
        subjectAnyone(),
        topicMark("personParticle", "person"),
        standaloneAction("activity", ["possibleMightBase", ...NINE], {
            learnerNote: "-(으)ㄹ 수도 있다 is -(으)ㄹ 수 있다 with 도 added: 'there is even the possibility'. The 도 is what turns ability into possibility. It hedges - use it when you genuinely do not know, not as politeness.",
        }),
    ],
});

add({
    id: "knowHowToActivity",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {activity}",
    english: "{person} know how to {activity}",
    englishByTense: tensed(
        "{person} know how to {activity}",
        "{person} knew how to {activity}",
        "{person} will know how to {activity}"
    ),
    notes: "Reaches knowHowEulJul. Ends in 알다, which is ㄹ-final, so a formal roll correctly gives 압니다.",
    slots: [
        subjectAnyone(),
        topicMark("personParticle", "person"),
        standaloneAction("activity", ["knowHowEulJul", ...NINE], {
            learnerNote: "-(으)ㄹ 줄 알다 is learned skill, not permission or possibility: 수영할 줄 알아요 means you can swim because you were taught. 줄 is a bound noun for 'the way of doing'. The negative swaps 알다 for 모르다, not 없다: 할 줄 몰라요.",
        }),
    ],
});

/* ============================================================ plans */

add({
    id: "decidedToDo",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {activity}",
    english: "{person} have decided to {activity}, you see",
    tags: ["spoken_ending"],
    notes: "Reaches decidedPlanBase AND explanatoryGeodeunyo. 기로 했다 is already past, so a past roll would give 했었어요 and a future roll 했을 거예요 - closing it with an untagged ender instead makes the pattern immune to the roll.",
    slots: [
        subjectAnyone(),
        topicMark("personParticle", "person"),
        standaloneAction("activity", ["decidedPlanBase", "explanatoryGeodeunyo"], {
            notes: "Two untagged definitions, both applied, in this order: 운동하다 -> 운동하기로 했다 -> 운동하기로 했거든요.",
            learnerNote: "-기로 하다 is a decision you made and are now committed to, almost always in the past tense: 하기로 했어요. -거든요 then supplies it as a reason the listener did not know. Together they answer an unasked 'why?'.",
        }),
    ],
});

add({
    id: "tentativePlan",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {activity}",
    english: "{person} plan to {activity}",
    englishByTense: tensed(
        "{person} plan to {activity}",
        "{person} planned to {activity}",
        "{person} will plan to {activity}"
    ),
    tags: ["construction_plan"],
    notes: "Reaches tentativePlanBase. construction:plan, a key nothing else claims.",
    slots: [
        subjectAnyone(),
        topicMark("personParticle", "person"),
        standaloneAction("activity", ["tentativePlanBase", ...NINE], {
            learnerNote: "-(으)려고 하다 is an intention you are holding rather than a plan you have fixed. 하려고 했어요 is the standard way to say 'I was going to' - including when you then did not. Compare 기로 했다, which is a decision already settled.",
        }),
    ],
});

add({
    id: "personalPreferenceWill",
    constructionType: "Preference",
    korean: "{food}{objParticle} {verb}",
    english: "I think I will {verb} the {food}",
    tags: ["spoken_ending"],
    notes: "Reaches personalWillPreference. Untagged and listed alone, so it applies on every roll and produces the casual 먹을래.",
    slots: [
        foodSlot(),
        objectMark("objParticle", "food"),
        namedAction("verb", ["eatCasual", "verb_toMake"], ["personalWillPreference"], {
            notes: "digeut_irregular verbs are kept out by naming ids: personalWillPreference has no ㄷ branch and would give 듣을래 for 들을래.",
            learnerNote: "-(으)ㄹ래 states what you feel like doing. It is casual and a little self-directed, so it works with friends and badly with strangers - 먹을래요 with 요 is about as formal as it gets. As a question it offers rather than asks: 먹을래? is 'want to eat?'.",
        }),
    ],
});

add({
    id: "statedIntention",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {activity}",
    english: "{person} says they will {activity}",
    englishByTense: tensed(
        "{person} says they will {activity}",
        "{person} said they would {activity}",
        "{person} will say they will {activity}"
    ),
    tags: ["quotative"],
    notes: "Reaches quotedIntentionWill. Ends in 하다, all nine land.",
    slots: [
        subjectSomeoneElse(),
        topicMark("personParticle", "person"),
        standaloneAction("activity", ["quotedIntentionWill", ...NINE], {
            learnerNote: "-겠다고 하다 reports someone declaring their own intention, which is what 겠 does in first person. Reporting a mere plan is -(으)ㄹ 거라고 하다; 겠다고 하다 carries the speaker's will, so it reads as a commitment or even a volunteering.",
        }),
    ],
});

add({
    id: "startedDoing",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {activity}",
    english: "{person} start {activity}(ing)",
    englishByTense: tensed(
        "{person} start {activity}(ing)",
        "{person} started {activity}(ing)",
        "{person} will start {activity}(ing)"
    ),
    notes: "Reaches startGiSijakhada. Ends in 시작하다, so applyAEO gives 시작해요 and 시작했어요.",
    slots: [
        subjectAnyone(),
        topicMark("personParticle", "person"),
        standaloneAction("activity", ["startGiSijakhada", ...NINE], {
            learnerNote: "-기 시작하다 nominalises the verb with 기 and then starts it. 기 is consonant-initial, so nothing irregular ever fires and ㄹ never drops: 놀기 시작했어요. The past is the form you will use most, since starts are usually reported after the fact.",
        }),
    ],
});

/* ============================================================ experience */

add({
    id: "haveBeenThereBefore",
    constructionType: "Location",
    korean: "{person}{personParticle} {place}{locationParticle} {motion}",
    english: "{person} have been to the {place} before",
    englishByTense: tensed(
        "{person} have been to the {place} before",
        "{person} had been to the {place} before",
        "{person} will have been to the {place} before"
    ),
    notes: "Reaches experienceJeokItda. Ends in 있다, which the rolled ending conjugates.",
    slots: [
        subjectAnyone(),
        topicMark("personParticle", "person"),
        placeSlot(),
        locationMark("locationParticle", "place"),
        namedAction("motion", ["verb_motion_toGo"], ["experienceJeokItda", ...NINE], {
            notes: "가다 only. The past attributive of a compound motion verb is fine, but 'have come to the town before' is not the English this pattern claims.",
            learnerNote: "-(으)ㄴ 적이 있다 is the past-experience form: 적 is a bound noun meaning 'occasion', so this is 'there is an occasion on which I went'. Use it for whether something has ever happened, not for when. The negative is 적이 없다.",
        }),
    ],
});

add({
    id: "tryTheFood",
    constructionType: "Request",
    korean: "{food}{objParticle} {verb}",
    english: "Try {verb}(ing) the {food}",
    englishByTense: tensed(
        "Try {verb}(ing) the {food}",
        "I tried {verb}(ing) the {food}",
        "I will try {verb}(ing) the {food}"
    ),
    tags: ["construction_attempt", "food"],
    notes: "Reaches tryDoingBase. construction:attempt, a key nothing else claims.",
    slots: [
        foodSlot(),
        objectMark("objParticle", "food"),
        namedAction("verb", ["eatCasual", "verb_toMake", "verb_toCook"], ["tryDoingBase", ...NINE], {
            learnerNote: "-아/어 보다 is attempting something, usually for the first time. 보다 is 'to see', so it is 'do it and see'. In the present it reads as an invitation - 먹어 봐요 is 'give it a try' - and in the past it is experience: 먹어 봤어요, 'I have tried it'.",
        }),
    ],
});

add({
    id: "haveTriedFood",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {food}{objParticle} {verb}",
    english: "{person} have tried {verb}(ing) the {food}",
    englishByTense: tensed(
        "{person} have tried {verb}(ing) the {food}",
        "{person} had tried {verb}(ing) the {food}",
        "{person} will have tried {verb}(ing) the {food}"
    ),
    tags: ["food"],
    notes: "Reaches triedExperienceBase. 봤다 is already past, but 봤었어요 and 봤을 거예요 are both real Korean, so all nine are safe here.",
    slots: [
        subjectAnyone(),
        topicMark("personParticle", "person"),
        foodSlot(),
        objectMark("objParticle", "food"),
        namedAction("verb", ["eatCasual", "verb_toMake", "verb_toCook"], ["triedExperienceBase", ...NINE], {
            notes: "The past-tense sibling of tryTheFood. Kept as its own definition because 아/어 봤다 is the form learners meet first.",
            learnerNote: "-아/어 봤다 is the past of -아/어 보다 and the ordinary way to ask whether someone has ever done something: 먹어 봤어요? It overlaps with -(으)ㄴ 적이 있다, but 봤다 implies you tried it deliberately, where 적이 있다 merely reports that it happened.",
        }),
    ],
});

add({
    id: "nearlyDidIt",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {activity}",
    english: "{person} almost {activity}(ed)",
    tags: ["past_only"],
    notes: "Reaches almostEulPponhada. The one pattern here that is tense-restricted: 뻔하다 is past by nature, so only the three past endings are listed and a present or future roll leaves the verb in dictionary form. Drill it under pastRecall or nearMissPast, both of which pin tense:past. The proper fix is a per-pattern variant restriction, which the engine does not have yet.",
    slots: [
        subjectAnyone(),
        topicMark("personParticle", "person"),
        standaloneAction("activity", ["almostEulPponhada", ...PAST_THREE], {
            notes: "politePast listed first so the no-profile path, which falls back to the first tagged definition, still produces a past form.",
            learnerNote: "-(으)ㄹ 뻔했다 is the near miss: it did not happen. 뻔 is a bound noun for 'the look of a thing', so this is 'it had the look of happening'. It is effectively always past - 뻔해요 is not how Korean reports a near miss.",
        }),
    ],
});

/* ============================================================ change */

add({
    id: "weatherTurning",
    constructionType: "BasicStatement",
    korean: "{weatherSubject_lit} {state}",
    english: "The weather is getting {state}",
    englishByTense: tensed(
        "The weather is getting {state}",
        "The weather got {state}",
        "The weather will get {state}"
    ),
    tags: ["construction_change"],
    notes: "Reaches becomeChangeBase. construction:change is shared with becomeNaturallyBase, so the two need separate patterns.",
    slots: [
        literal("weatherSubject_lit", "날씨가"),
        stateSlot("state", "weather_state", "weatherCold", ["becomeChangeBase", ...NINE], {
            blockedTags: ["hieut_irregular"],
            notes: "hieut_irregular blocked because becomeChangeBase has no ㅎ branch: 그렇다 would come out 그렇어져요 instead of 그래져요. The weather_state pool carries no ㅎ word today, so this is a guard against a future one.",
            learnerNote: "-아/어지다 turns a state into a change of state: 춥다 is 'cold', 추워지다 is 'getting cold'. It attaches to the 아/어 stem, so the same contractions apply as in 아/어요 - 추워요 and 추워져요 share their first half. Only adjectives take it.",
        }),
    ],
});

add({
    id: "endedUpDoing",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {activity}",
    english: "{person} end up {activity}(ing)",
    englishByTense: tensed(
        "{person} end up {activity}(ing)",
        "{person} ended up {activity}(ing)",
        "{person} will end up {activity}(ing)"
    ),
    tags: ["construction_change"],
    notes: "Reaches becomeNaturallyBase. Ends in 되다, which applyAEO contracts to 돼요 and 됐어요.",
    slots: [
        subjectAnyone(),
        topicMark("personParticle", "person"),
        standaloneAction("activity", ["becomeNaturallyBase", ...NINE], {
            learnerNote: "-게 되다 says the situation brought the action about rather than you choosing it. 하게 됐어요 is how Korean reports things that happened to you - moving city, changing job, ending up somewhere. Saying 했어요 instead claims the decision as yours.",
        }),
    ],
});

add({
    id: "finishedItOff",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {food}{objParticle} {verb}",
    english: "{person} go and {verb} the whole {food}",
    englishByTense: tensed(
        "{person} go and {verb} the whole {food}",
        "{person} went and {verb}(ed) the whole {food}",
        "{person} will go and {verb} the whole {food}"
    ),
    tags: ["food"],
    notes: "Reaches finishCompletelyBase. Ends in 버리다, which the rolled ending conjugates.",
    slots: [
        subjectAnyone(),
        topicMark("personParticle", "person"),
        foodSlot(),
        objectMark("objParticle", "food"),
        namedAction("verb", ["eatCasual"], ["finishCompletelyBase", ...NINE], {
            learnerNote: "-아/어 버리다 finishes something off, with feeling attached: relief, regret, or a touch of defiance. 먹어 버렸어요 is not 'I ate it' but 'I went ahead and ate the lot'. 버리다 on its own means 'to throw away', which is where the finality comes from.",
        }),
    ],
});

/* ============================================================ rules and advice */

add({
    id: "mustNotGoThere",
    constructionType: "Location",
    korean: "{place}{locationParticle} {motion}",
    english: "You must not {motion} to the {place}",
    englishByTense: tensed(
        "You must not {motion} to the {place}",
        "You were not allowed to {motion} to the {place}",
        "You will not be allowed to {motion} to the {place}"
    ),
    tags: ["negation"],
    notes: "Reaches prohibitionMyeonAn. Ends in 되다, so all nine land: 가면 안 돼요, 가면 안 됐어요, 가면 안 될 거예요.",
    slots: [
        placeSlot(),
        locationMark("locationParticle", "place"),
        slot({
            id: "motion",
            category: "Action",
            role: "PredicateAction",
            allowedTags: ["verb_takes_destination"],
            blockedTags: ["honorable"],
            fallbackMorphemeId: "verb_motion_toGo",
            alterationDefinitionIds: ["prohibitionMyeonAn", ...NINE],
            notes: "digeut_irregular is not blocked here: prohibitionMyeonAn carries a ㄷ rule, so 듣다 would give 들으면. No motion verb is a ㄷ irregular anyway.",
            learnerNote: "-(으)면 안 되다 states a rule rather than telling one person off. It is literally 'if you do, it does not work out'. 지 마세요 is the direct command to the person in front of you; 면 안 돼요 is the sign on the wall.",
        }),
    ],
});

add({
    id: "hadBetterDoNow",
    constructionType: "BasicStatement",
    korean: "{now_lit} {activity}",
    english: "You had better {activity} now",
    tags: ["spoken_ending"],
    notes: "Reaches advisoryNeunGe. A complete polite ender with 요 already in it, so it is listed alone.",
    slots: [
        literal("now_lit", "지금", "now"),
        standaloneAction("activity", ["advisoryNeunGe"], {
            learnerNote: "-는 게 좋겠어요 is advice, built from the present attributive 는 plus 것 (shortened to 게) plus 좋겠어요, 'it would be good'. 겠 is what makes it advice rather than a statement of fact. ㄹ drops before 는: 놀다 becomes 노는 게 좋겠어요.",
        }),
    ],
});

/* ============================================================ appearance and inference */

add({
    id: "looksLikeState",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {state}",
    english: "{person} looks {state}",
    englishByTense: tensed(
        "{person} looks {state}",
        "{person} looked {state}",
        "{person} will look {state}"
    ),
    notes: "Reaches looksLikeBoida. Ends in 보이다, which applyAEO contracts to 보여요.",
    slots: [
        subjectSomeoneElse("person", "I blocked: 보이다 is how something looks to an observer, which you cannot be of yourself."),
        topicMark("personParticle", "person"),
        stateSlot("state", "feeling", "feelTired", ["looksLikeBoida", ...NINE], {
            learnerNote: "-아/어 보이다 is a visual impression: 피곤해 보여요 means you look tired to me. It is adjectives only. Compare -나 보다, which is a guess from any evidence, and -(으)ㄴ 것 같다, which is a hedged opinion.",
        }),
    ],
});

add({
    id: "guessFromEvidence",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {activity}",
    english: "{person} must be {activity}(ing)",
    tags: ["spoken_ending"],
    notes: "Reaches looksLikeBase, closed by reactionNeyo. 나 보다 cannot take a past or future ending - the tense belongs on the first verb - so an untagged ender is used instead of the nine.",
    slots: [
        subjectSomeoneElse(),
        topicMark("personParticle", "person"),
        standaloneAction("activity", ["looksLikeBase", "reactionNeyo"], {
            notes: "Both untagged, both applied, in this order: 운동하다 -> 운동하나 보다 -> 운동하나 보네요.",
            learnerNote: "-나 보다 is an inference from evidence: you see the gym bag and conclude. Action verbs take 나 보다, adjectives take -(으)ㄴ가 보다, and 있다/없다 side with the verbs. The tense goes on the first verb, never on 보다: 먹었나 봐요, not 먹나 봤어요.",
        }),
    ],
});

add({
    id: "mustBeTasty",
    constructionType: "BasicStatement",
    korean: "{food}{topicParticle} {taste}",
    english: "The {food} must be {taste}",
    tags: ["food", "spoken_ending"],
    notes: "Reaches intentionGetda, closed by reactionNeyo. 겠 takes present endings only - a past roll gives 맛있겠었어요 - so the roll is sidestepped with an untagged ender.",
    slots: [
        foodSlot(),
        topicMark("topicParticle", "food"),
        stateSlot("taste", "taste", "tasty", ["intentionGetda", "reactionNeyo"], {
            notes: "Both untagged, both applied, in this order: 맛있다 -> 맛있겠다 -> 맛있겠네요.",
            learnerNote: "-겠 on someone else's situation is a guess from what is in front of you: 맛있겠네요 said over a plate you have not tasted. On your own actions the same 겠 is will or intention: 제가 하겠습니다. It cannot carry past tense - the past guess is 았/었겠어요.",
        }),
    ],
});

add({
    id: "seemsToBeOpinion",
    constructionType: "BasicStatement",
    korean: "{topic}{subjParticle} {opinion}",
    english: "{topic} seems to be {opinion}",
    englishByTense: tensed(
        "{topic} seems to be {opinion}",
        "{topic} seemed to be {opinion}",
        "{topic} will seem to be {opinion}"
    ),
    tags: ["topic"],
    notes: "Reaches uncertainObservationBase, which hedgedOpinion gave up when thinkStatement took the construction bucket there.",
    slots: [
        topicSlot(),
        subjectMark("subjParticle", "topic"),
        stateSlot("opinion", "opinion", "opinion_interesting", ["uncertainObservationBase", ...NINE], {
            learnerNote: "-(으)ㄴ/는 것 같다 hedges a judgement about something as it is now. Adjectives take -(으)ㄴ, verbs take 는. It is the softest of the guessing forms and Korean uses it constantly, where English would just assert. Compare -(으)ㄹ 것 같다, which guesses about what is not yet settled.",
        }),
    ],
});

add({
    id: "predictedOpinion",
    constructionType: "BasicStatement",
    korean: "{topic}{subjParticle} {opinion}",
    english: "I think {topic} will be {opinion}",
    englishByTense: tensed(
        "I think {topic} will be {opinion}",
        "I thought {topic} would be {opinion}",
        "I think {topic} will be {opinion}"
    ),
    tags: ["topic", "construction_guess"],
    notes: "Reaches predictionGuessBase, which is listed in hedgedOpinion but can never fire there: thinkStatement claims the same construction key and comes first.",
    slots: [
        topicSlot(),
        subjectMark("subjParticle", "topic"),
        stateSlot("opinion", "opinion", "opinion_interesting", ["predictionGuessBase", ...NINE], {
            blockedTags: ["hieut_irregular"],
            notes: "hieut_irregular blocked because predictionGuessBase has no ㅎ branch and would give 그렇을 것 같다. The opinion pool carries no ㅎ word today, so this guards a future one.",
            learnerNote: "-(으)ㄹ 것 같다 guesses about something unsettled - what you have not seen, tasted or lived through yet. 재미있을 것 같아요 is said before the film; 재미있는 것 같아요 is said during it. The (으)ㄹ is the same future attributive as in 거예요.",
        }),
    ],
});

add({
    id: "realizedOpinion",
    constructionType: "BasicStatement",
    korean: "{topic}{subjParticle} {opinion}",
    english: "Oh - {topic} is {opinion}",
    tags: ["topic", "spoken_ending"],
    notes: "Reaches realizationGun. Descriptives only: an action verb needs 는군, which this definition does not build - 먹군 rather than 먹는군. realizationGunyo handles both and already has a pattern.",
    slots: [
        topicSlot(),
        subjectMark("subjParticle", "topic"),
        stateSlot("opinion", "opinion", "opinion_interesting", ["realizationGun"], {
            learnerNote: "-군 is the casual twin of -군요: the penny dropping, said to yourself or to someone close. In speech you will more often hear -구나, which is the same ending with a softer tail. Adjectives take bare 군; verbs need 는군, so this pattern stays on adjectives.",
        }),
    ],
});

add({
    id: "reactedFeeling",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {state}",
    english: "Oh - {person} is {state}",
    tags: ["spoken_ending"],
    notes: "Reaches reactionNe, the casual twin of reactionNeyo. The feeling pool carries no ㄹ-final word, which matters because reactionNe does not drop ㄹ before ㄴ.",
    slots: [
        subjectSomeoneElse("person", "I blocked: 네 reacts to something you have just noticed, which is rarely your own state."),
        topicMark("personParticle", "person"),
        stateSlot("state", "feeling", "feelTired", ["reactionNe"], {
            learnerNote: "-네 is the small noise you make on noticing something. It is the single most common spoken ending in Korean and the casual form of -네요. It reacts; it does not inform. Saying 피곤하네 about your own tiredness is possible but reads as if you had only just realised.",
        }),
    ],
});

add({
    id: "confirmedTaste",
    constructionType: "BasicStatement",
    korean: "{food}{topicParticle} {taste}",
    english: "The {food} is {taste}, isn't it",
    tags: ["food", "spoken_ending"],
    notes: "Reaches confirmationJiyo, the unshortened form of the 죠 that tagQuestion already drills. 지 is consonant-initial, so every host is safe including the ㄹ-final and irregular ones.",
    slots: [
        foodSlot(),
        topicMark("topicParticle", "food"),
        stateSlot("taste", "taste", "tasty", ["confirmationJiyo"], {
            learnerNote: "-지요 assumes the listener already agrees. Written out it looks formal; spoken it almost always contracts to -죠, which is what you will hear. Use it to invite agreement, not to ask a real question - a genuine question wants -아/어요?.",
        }),
    ],
});

add({
    id: "sharedKnowledgeOpinion",
    constructionType: "BasicStatement",
    korean: "{topic}{subjParticle} {opinion}",
    english: "{topic} is {opinion}, you know",
    tags: ["topic", "spoken_ending"],
    notes: "Reaches sharedKnowledgeJanayo. Complete polite ender, listed alone.",
    slots: [
        topicSlot(),
        subjectMark("subjParticle", "topic"),
        stateSlot("opinion", "opinion", "opinion_interesting", ["sharedKnowledgeJanayo"], {
            learnerNote: "-잖아요 appeals to what the listener already knows, often with a hint of 'as I said'. It is the mirror of -거든요, which supplies news. Because it can sound like a reproach, keep it for people you are comfortable with.",
        }),
    ],
});

add({
    id: "explainedFeeling",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {state}",
    english: "{person} am {state}, you see",
    tags: ["spoken_ending"],
    notes: "Reaches explanatoryGeodeunyo on its own, as well as decidedToDo reaching it in a chain. Complete polite ender, listed alone.",
    slots: [
        subjectI(),
        topicMark("personParticle", "person"),
        stateSlot("state", "feeling", "feelTired", ["explanatoryGeodeunyo"], {
            learnerNote: "-거든요 offers a reason the listener did not have. It answers a question they have not asked, which is why it so often follows a refusal: 못 가요. 일이 있거든요. 거 is consonant-initial, so ㄹ does not drop and no irregular fires.",
        }),
    ],
});

/* ============================================================ third-person want */

add({
    id: "thirdPersonWant",
    constructionType: "Preference",
    korean: "{person}{personParticle} {food}{objParticle} {verb}",
    english: "{person} wants to {verb} the {food}",
    englishByTense: tensed(
        "{person} wants to {verb} the {food}",
        "{person} wanted to {verb} the {food}",
        "{person} will want to {verb} the {food}"
    ),
    tags: ["construction_want", "food"],
    notes: "Reaches thirdPersonWantBase. Untagged, so the drillWant profile's construction:want roll is inert here - the pattern carries the tag only so that profile selects it.",
    slots: [
        subjectSomeoneElse("person", "I blocked: 고 싶어 하다 is for other people's wants. Your own is 고 싶다, which wantToEat already drills."),
        topicMark("personParticle", "person"),
        foodSlot(),
        objectMark("objParticle", "food"),
        namedAction("verb", ["eatCasual", "verb_toMake", "verb_toCook"], ["thirdPersonWantBase", ...NINE], {
            learnerNote: "Korean will not let you assert someone else's inner state directly, so 고 싶다 becomes 고 싶어 하다 in the third person: the 하다 turns the feeling into observable behaviour. 친구는 먹고 싶어요 is a mistake learners make for years.",
        }),
    ],
});

/* ============================================================ short negation */

function shortNegationPattern(id, morphemeId, definitionId, english, learnerNote) {
    add({
        id,
        constructionType: "BasicStatement",
        korean: "{person}{personParticle} {negation} {activity}",
        english: english.present,
        englishByTense: tensed(english.present, english.past, english.future),
        tags: ["negation"],
        notes: `Reaches ${definitionId}. The engine has no prepend operation, so short negation is a slot in front of the verb rather than something done to the verb. The slot deliberately has no linkedSlotId: a link points backwards, and there is nothing behind this slot to agree with.`,
        slots: [
            subjectAnyone(),
            topicMark("personParticle", "person"),
            slot({
                id: "negation",
                category: "Particle",
                role: "ParticleMarker",
                allowedMorphemeIds: [morphemeId],
                fallbackMorphemeId: morphemeId,
                alterationDefinitionIds: [definitionId],
                notes: "No linkedSlotId on purpose. A linked slot is dropped when its partner has not resolved yet, and the verb resolves after this one. The rule has no conditions, so nothing is lost.",
            }),
            standaloneAction("activity", NINE, {
                blockedTags: ["verb_motion", "honorable", "verb_speech", "hada_verb", ...BROKEN_IRREGULARS],
                fallbackMorphemeId: "sleepCasual",
                notes: "hada_verb blocked: 운동하다 splits as 운동 안 해요, and 안 운동해요 is wrong. That leaves 자다 and 놀다.",
                learnerNote,
            }),
        ],
    });
}

shortNegationPattern(
    "shortNegatedActivity",
    "negation_an",
    "shortNegationAn",
    {
        present: "{person} do not {activity}",
        past: "{person} did not {activity}",
        future: "{person} will not {activity}",
    },
    "안 in front of the verb is the everyday negation, shorter and more spoken than -지 않다. The one trap is 하다 compounds: the 안 goes inside, between the noun and 하다 - 운동 안 해요, never 안 운동해요."
);

shortNegationPattern(
    "shortCannotActivity",
    "negation_mot",
    "shortNegationMot",
    {
        present: "{person} cannot {activity}",
        past: "{person} could not {activity}",
        future: "{person} will not be able to {activity}",
    },
    "못 in front of the verb is inability or an outside obstacle, as against 안, which is choice. 안 가요 means you are not going; 못 가요 means you cannot. Same 하다 trap: 운동 못 해요."
);

add({
    id: "onlyThisDrinkLeft",
    constructionType: "BasicStatement",
    korean: "{drink}{onlyParticle} {existVerb}",
    english: "There is only {drink}",
    englishByTense: tensed(
        "There is only {drink}",
        "There was only {drink}",
        "There will only be {drink}"
    ),
    notes: "Reaches exclusiveOnlyParticle. 밖에 requires a negative predicate, so the verb slot is pinned to 없다 - pairing it with 있다 would produce 물밖에 있어요, which is not Korean.",
    slots: [
        slot({
            id: "drink",
            category: "Drink",
            role: "Object",
            fallbackMorphemeId: "drink_water",
            notes: "No tag rule: every Drink is a legitimate host for 밖에.",
        }),
        slot({
            id: "onlyParticle",
            category: "Particle",
            role: "ParticleMarker",
            allowedMorphemeIds: ["particle_only"],
            linkedSlotId: "drink",
            fallbackMorphemeId: "particle_only",
            alterationDefinitionIds: ["exclusiveOnlyParticle"],
        }),
        slot({
            id: "existVerb",
            category: "DescriptiveState",
            role: "PredicateState",
            allowedMorphemeIds: ["isntNonExistence"],
            fallbackMorphemeId: "isntNonExistence",
            alterationDefinitionIds: NINE,
            notes: "없다 only, and that is the whole point of the pattern.",
            learnerNote: "밖에 means 'only', but it is built from 밖 (outside) and so demands a negative: 물밖에 없어요 is 'outside of water there is nothing'. Pair it with 있어요 and the sentence collapses. The positive 'only' is 만: 물만 있어요.",
        }),
    ],
});

/* ============================================================ comparison */

add({
    id: "soundsLikeSomeone",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {model}{likeParticle} {activity}",
    english: "{person} {activity} like a {model}",
    englishByTense: tensed(
        "{person} {activity} like a {model}",
        "{person} {activity}(ed) like a {model}",
        "{person} will {activity} like a {model}"
    ),
    notes: "Reaches comparisonLikeParticle. 처럼 is invariant, so the definition has one unconditional rule.",
    slots: [
        subjectAnyone(),
        topicMark("personParticle", "person"),
        slot({
            id: "model",
            category: "Person",
            role: "Object",
            allowedTags: ["job"],
            blockedTags: ["honorable", "title"],
            fallbackMorphemeId: "job_singer",
            notes: "A job noun, so the comparison is to a type of person rather than to a specific relative.",
        }),
        slot({
            id: "likeParticle",
            category: "Particle",
            role: "ParticleMarker",
            allowedMorphemeIds: ["particle_like"],
            linkedSlotId: "model",
            fallbackMorphemeId: "particle_like",
            alterationDefinitionIds: ["comparisonLikeParticle"],
        }),
        namedAction("activity", ["speakCasual", "verb_toCook", "verb_toExercise"], NINE, {
            notes: "Verbs a job noun can plausibly be compared on.",
            learnerNote: "처럼 marks resemblance and attaches straight to the noun with no batchim agreement at all. 같이 does the same job and is slightly more spoken. Neither needs a particle in front of it - 가수처럼, not 가수를처럼.",
        }),
    ],
});

add({
    id: "preferredOverOther",
    constructionType: "Preference",
    korean: "{other}{thanParticle} {choice}{subjParticle} 더 {state}",
    english: "{choice} tastes better than {other}",
    englishByTense: tensed(
        "{choice} tastes better than {other}",
        "{choice} tasted better than {other}",
        "{choice} will taste better than {other}"
    ),
    notes: "Reaches comparisonThanParticle. 더 stays in the template as a literal because 보다 without 더 is still grammatical and both are worth drilling. The two drink pools are disjoint by id so the sentence can never compare something to itself.",
    slots: [
        slot({
            id: "other",
            category: "Drink",
            role: "Object",
            allowedMorphemeIds: ["drink_coffee", "drink_cola", "drink_beer", "drink_soju"],
            fallbackMorphemeId: "drink_coffee",
            notes: "Disjoint from the choice pool: the engine cannot express 'pick a different one', so the two pools are kept apart by hand.",
        }),
        slot({
            id: "thanParticle",
            category: "Particle",
            role: "ParticleMarker",
            allowedMorphemeIds: ["particle_comparison"],
            linkedSlotId: "other",
            fallbackMorphemeId: "particle_comparison",
            alterationDefinitionIds: ["comparisonThanParticle"],
        }),
        slot({
            id: "choice",
            category: "Drink",
            role: "Subject",
            allowedMorphemeIds: ["drink_tea", "drink_water", "drink_juice", "drink_milk"],
            fallbackMorphemeId: "drink_tea",
        }),
        subjectMark("subjParticle", "choice"),
        slot({
            id: "state",
            category: "DescriptiveState",
            role: "PredicateState",
            allowedMorphemeIds: ["tasty"],
            fallbackMorphemeId: "tasty",
            alterationDefinitionIds: NINE,
            notes: "맛있다 alone. 좋다 would be just as good Korean - 커피보다 차가 더 좋아요 - but 'more good' is not English, and the template has to read as one sentence.",
            learnerNote: "보다 marks the thing being compared against and comes before the winner, which is the opposite of English word order: 커피보다 차가 좋아요 is 'tea is better than coffee'. 더 is optional and only emphasises. Do not confuse this 보다 with the verb 보다, to see.",
        }),
    ],
});

add({
    id: "headedTowardPlace",
    constructionType: "Location",
    korean: "{person}{personParticle} {place}{directionParticle} {motion}",
    english: "{person} head toward the {place}",
    englishByTense: tensed(
        "{person} head toward the {place}",
        "{person} headed toward the {place}",
        "{person} will head toward the {place}"
    ),
    notes: "Reaches instrumentalDirectionParticle. The three rules read the LINKED slot's batchim, so the particle slot must name place as its link or every condition fails and 으로 is left unchanged.",
    slots: [
        subjectAnyone(),
        topicMark("personParticle", "person"),
        placeSlot(),
        slot({
            id: "directionParticle",
            category: "Particle",
            role: "ParticleMarker",
            allowedMorphemeIds: ["particle_instrumental_direction"],
            linkedSlotId: "place",
            requiresSlotId: "place",
            fallbackMorphemeId: "particle_instrumental_direction",
            alterationDefinitionIds: ["instrumentalDirectionParticle"],
            notes: "집 -> 집으로, 대학교 -> 대학교로, 극장 -> 극장으로. ㄹ-final nouns take 로 rather than 으로.",
        }),
        slot({
            id: "motion",
            category: "Action",
            role: "PredicateAction",
            allowedTags: ["verb_takes_destination"],
            blockedTags: ["honorable"],
            fallbackMorphemeId: "verb_motion_toGo",
            alterationDefinitionIds: NINE,
            learnerNote: "(으)로 is direction rather than destination: 집에 가요 is going home, 집으로 가요 is heading homewards. The same particle also marks the means - 버스로 (by bus), 한국어로 (in Korean). Nouns ending in ㄹ take plain 로, which is why it is 지하철로 and not 지하철으로.",
        }),
    ],
});

/* ============================================================ attributive past */

add({
    id: "atePastMadeFood",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {madeVerb} {food}{objParticle} {eatVerb}",
    english: "{person} {eatVerb} the {food} {person} {madeVerb}(ed)",
    englishByTense: tensed(
        "{person} {eatVerb} the {food} {person} {madeVerb}(ed)",
        "{person} {eatVerb}(ed) the {food} {person} {madeVerb}(ed)",
        "{person} will {eatVerb} the {food} {person} {madeVerb}(ed)"
    ),
    tags: ["food"],
    notes: "Reaches attributivePast. A modifier is not the sentence predicate, so no ending ever follows it and the slot lists the definition alone - the tense roll lands on eatVerb instead.",
    slots: [
        subjectI("The English names {person} twice; the renderer replaces every occurrence."),
        topicMark("personParticle", "person"),
        namedAction("madeVerb", ["verb_toMake", "verb_toCook"], ["attributivePast"], {
            role: "AttributiveModifier",
            notes: "만든 김밥, 요리한 김밥. Action only: on an adjective, (으)ㄴ is the PRESENT attributive, so 좋은 means good now, not formerly good.",
            learnerNote: "-(으)ㄴ is the past attributive: it turns a verb into something that modifies a noun. 만든 김밥 is gimbap that was made. ㄹ drops first - 만들다 gives 만든, 놀다 gives 논. Its present counterpart is 는 (만드는 김밥, gimbap being made).",
        }),
        foodSlot(),
        objectMark("objParticle", "food", "Agrees with the food noun, not with the modifier in front of it."),
        namedAction("eatVerb", ["eatCasual"], NINE),
    ],
});

/* ============================================================ connectors */

function twoClause(spec) {
    add({
        id: spec.id,
        constructionType: "BasicStatement",
        korean: spec.korean,
        english: spec.english,
        englishByTense: spec.englishByTense,
        tags: ["twoclause", ...(spec.extraTags ?? [])],
        notes: spec.notes,
        slots: spec.slots,
    });
}

twoClause({
    id: "ifTiredThenRest",
    korean: "{person}{personParticle} {state} {activity}",
    english: "If {person} am {state}, {person} {activity}",
    englishByTense: tensed(
        "If {person} am {state}, {person} {activity}",
        "If {person} was {state}, {person} {activity}(ed)",
        "If {person} am {state}, {person} will {activity}"
    ),
    notes: "Reaches conditionalMyeon. Clause one carries the connector and never a tense ending; clause two closes the sentence.",
    slots: [
        subjectI("The English names {person} twice."),
        topicMark("personParticle", "person"),
        stateSlot("state", "feeling", "feelTired", ["conditionalMyeon"], {
            blockedTags: ["hieut_irregular"],
            notes: "Clause one. hieut_irregular blocked only because 'If I am so-so' reads badly in English - the ㅎ rule itself is correct and gives 그러면.",
            learnerNote: "-(으)면 is the conditional, covering both English 'if' and 'when'. 면 is consonant-initial after ㄹ but vowel-initial everywhere else, which is why 살면 keeps its ㄹ while 먹으면 needs 으. Both irregulars rebuild the stem first: 추우면, 들으면.",
        }),
        standaloneAction("activity", NINE, {
            fallbackMorphemeId: "sleepCasual",
            notes: "Clause two. Only this clause takes the rolled tense and speech level.",
        }),
    ],
});

twoClause({
    id: "intentThenPractice",
    korean: "{person}{personParticle} {goal} {activity}",
    english: "If {person} want to {goal}, {person} have to {activity}",
    englishByTense: tensed(
        "If {person} want to {goal}, {person} have to {activity}",
        "If {person} wanted to {goal}, {person} had to {activity}",
        "If {person} want to {goal}, {person} will have to {activity}"
    ),
    extraTags: ["construction_obligation"],
    notes: "Reaches intentConditional. The second clause reuses obligationHadaBase, which externalObligation already drills - the new ground here is clause one.",
    slots: [
        subjectI("The English names {person} twice."),
        topicMark("personParticle", "person"),
        namedAction("goal", ["verb_toCook", "verb_toMake", "verb_toExercise"], ["intentConditional"], {
            notes: "Clause one. Action only: 려면 is volitional, and 추우려면 is not Korean.",
            learnerNote: "-(으)려면 is 'if you intend to', built from the intention form -(으)려고 plus the conditional 면. It sets up advice or a requirement, so the second clause is almost always an obligation or a recommendation. Only ever with verbs you can choose to do.",
        }),
        namedAction("activity", ["verb_toPractice"], ["obligationHadaBase", ...NINE], {
            notes: "Clause two. 연습하다 only, so the advice always makes sense.",
        }),
    ],
});

twoClause({
    id: "evenIfTiredExercise",
    korean: "{person}{personParticle} {state} {activity}",
    english: "Even if {person} am {state}, {person} {activity}",
    englishByTense: tensed(
        "Even if {person} am {state}, {person} {activity}",
        "Even though {person} was {state}, {person} {activity}(ed)",
        "Even if {person} am {state}, {person} will {activity}"
    ),
    notes: "Reaches concessiveEodo. Same 아/어 machinery as conjunctionTemporalAndThen with 도 in place of 서.",
    slots: [
        subjectI("The English names {person} twice."),
        topicMark("personParticle", "person"),
        stateSlot("state", "feeling", "feelTired", ["concessiveEodo"], {
            notes: "Clause one. The ㅂ irregulars in the feeling pool matter here - 춥다 gives 추워도, not 춥어도.",
            learnerNote: "-아/어도 is 'even if' or 'even though'. It is the 아/어 stem plus 도, the same 'also' particle, so the contractions match 아/어요: 피곤해요 and 피곤해도. The second clause carries the tense; 아/어도 itself never does.",
        }),
        standaloneAction("activity", NINE, {
            notes: "Clause two. Only this clause takes the rolled tense and speech level.",
        }),
    ],
});

twoClause({
    id: "becauseTiredSleep",
    korean: "{person}{personParticle} {state} {activity}",
    english: "Because {person} am {state}, {person} {activity}",
    englishByTense: tensed(
        "Because {person} am {state}, {person} {activity}",
        "Because {person} was {state}, {person} {activity}(ed)",
        "Because {person} am {state}, {person} will {activity}"
    ),
    notes: "Reaches reasonGiTtaemune. 기 is consonant-initial, so no irregular fires and ㄹ never drops: one rule covers every word.",
    slots: [
        subjectI("The English names {person} twice."),
        topicMark("personParticle", "person"),
        stateSlot("state", "feeling", "feelTired", ["reasonGiTtaemune"], {
            notes: "Clause one, present only. The past is 았/었기 때문에 and wants its own definition.",
            learnerNote: "-기 때문에 gives a reason, and it is heavier than -아/어서: more written, more formal, and it states cause rather than just linking events. 때문 is a noun meaning 'cause', which is why the verb has to be nominalised with 기 first.",
        }),
        standaloneAction("activity", NINE, {
            fallbackMorphemeId: "sleepCasual",
            notes: "Clause two. Only this clause takes the rolled tense and speech level.",
        }),
    ],
});

twoClause({
    id: "beforeSleepingClean",
    korean: "{person}{personParticle} {act1} {act2}",
    english: "Before {person} {act1}, {person} {act2}",
    englishByTense: tensed(
        "Before {person} {act1}, {person} {act2}",
        "Before {person} {act1}, {person} {act2}(ed)",
        "Before {person} {act1}, {person} will {act2}"
    ),
    notes: "Reaches beforeGiJeone. The two action pools are disjoint by id so the sentence cannot say 'before I sleep, I sleep'.",
    slots: [
        subjectI("The English names {person} twice."),
        topicMark("personParticle", "person"),
        namedAction("act1", ["sleepCasual", "verb_toExercise"], ["beforeGiJeone"], {
            notes: "Clause one. Disjoint from act2.",
            learnerNote: "-기 전에 is 'before doing'. 전 is a noun meaning 'before', so the verb is nominalised with 기 first - and because 기 is consonant-initial, nothing irregular happens. The opposite is -(으)ㄴ 후에 or -고 나서.",
        }),
        namedAction("act2", ["verb_toClean", "verb_toCook"], NINE, {
            notes: "Clause two. Only this clause takes the rolled tense and speech level.",
        }),
    ],
});

twoClause({
    id: "whenExercisingHappy",
    korean: "{person}{personParticle} {act1} {state}",
    english: "When {person} {act1}, {person} am {state}",
    englishByTense: tensed(
        "When {person} {act1}, {person} am {state}",
        "When {person} {act1}, {person} was {state}",
        "When {person} {act1}, {person} will be {state}"
    ),
    notes: "Reaches whenEulTtae. The (으)ㄹ shape already used by canDoBase and politeFutureSelf, with the same four irregulars.",
    slots: [
        subjectI("The English names {person} twice."),
        topicMark("personParticle", "person"),
        namedAction("act1", ["verb_toExercise", "verb_toCook", "verb_toPlay"], ["whenEulTtae"], {
            notes: "Clause one. 놀다 is included on purpose: it exercises the ㄹ rule and gives 놀 때.",
            learnerNote: "-(으)ㄹ 때 is 'when' or 'while'. 때 is a noun meaning 'time', and the (으)ㄹ in front of it is the same future attributive as in 거예요 - Korean uses it for any unanchored time, not just future ones. For a completed one-off event, 았/었을 때.",
        }),
        stateSlot("state", "feeling", "feelHappy", NINE, {
            notes: "Clause two. Only this clause takes the rolled tense and speech level.",
        }),
    ],
});

twoClause({
    id: "afterExercisingSleep",
    korean: "{person}{personParticle} {act1} {act2}",
    english: "After {person} {act1}, {person} {act2}",
    englishByTense: tensed(
        "After {person} {act1}, {person} {act2}",
        "After {person} {act1}, {person} {act2}(ed)",
        "After {person} {act1}, {person} will {act2}"
    ),
    notes: "Reaches afterGoNaseo. Disjoint action pools, as in beforeSleepingClean.",
    slots: [
        subjectI("The English names {person} twice."),
        topicMark("personParticle", "person"),
        namedAction("act1", ["verb_toExercise", "verb_toCook", "verb_toClean"], ["afterGoNaseo"], {
            notes: "Clause one. Disjoint from act2.",
            learnerNote: "-고 나서 insists clause one finished before clause two began, which plain -고 does not. 나다 is 'to come out', so it is 'having come out of doing'. Use it when sequence matters; use -고 when you are just listing.",
        }),
        namedAction("act2", ["sleepCasual", "verb_toPlay"], NINE, {
            notes: "Clause two. Only this clause takes the rolled tense and speech level.",
        }),
    ],
});

twoClause({
    id: "assoonasHomeSleep",
    korean: "{person}{personParticle} {place}{locationParticle} {act1} {act2}",
    english: "As soon as {person} {act1} to the {place}, {person} {act2}",
    englishByTense: tensed(
        "As soon as {person} {act1} to the {place}, {person} {act2}",
        "As soon as {person} {act1} to the {place}, {person} {act2}(ed)",
        "As soon as {person} {act1} to the {place}, {person} will {act2}"
    ),
    notes: "Reaches assoonasJamaja. Tenseless by nature, so clause two carries the tense.",
    slots: [
        subjectI("The English names {person} twice."),
        topicMark("personParticle", "person"),
        placeSlot(),
        locationMark("locationParticle", "place"),
        namedAction("act1", ["verb_motion_toCome", "verb_motion_toGo"], ["assoonasJamaja"], {
            notes: "Clause one. 오자마자, 가자마자.",
            learnerNote: "-자마자 is 'the moment that'. It carries no tense of its own - 왔자마자 is wrong - so the second clause decides when it all happened. It also implies no gap at all, which is what separates it from -고 나서.",
        }),
        namedAction("act2", ["sleepCasual", "verb_toClean"], NINE, {
            notes: "Clause two. Only this clause takes the rolled tense and speech level.",
        }),
    ],
});

twoClause({
    id: "interruptedActivity",
    korean: "{person}{personParticle} {act1} {act2}",
    english: "{person} was {act1}(ing) and then {person} {act2}",
    englishByTense: tensed(
        "{person} {act1} for a while and then {person} {act2}",
        "{person} was {act1}(ing) and then {person} {act2}(ed)",
        "{person} will {act1} for a while and then {person} will {act2}"
    ),
    notes: "Reaches interruptedDaga. The opposite of 고 나서: clause one was broken off rather than completed, which is what makes the two worth drilling against each other.",
    slots: [
        subjectI("The English names {person} twice."),
        topicMark("personParticle", "person"),
        namedAction("act1", ["verb_toExercise", "verb_toCook", "verb_toClean"], ["interruptedDaga"], {
            notes: "Clause one. Disjoint from act2.",
            learnerNote: "-다가 breaks off one action for another: 공부하다가 잤어요 is 'I was studying, and then I fell asleep'. The subject has to stay the same across both clauses. Dropping the 가 (공부하다 잤어요) is common in speech and means the same thing.",
        }),
        namedAction("act2", ["sleepCasual", "verb_toPlay"], NINE, {
            notes: "Clause two. Only this clause takes the rolled tense and speech level.",
        }),
    ],
});

twoClause({
    id: "whileCookingPlay",
    korean: "{person}{personParticle} {act1} {act2}",
    english: "{person} {act2} while {act1}(ing)",
    englishByTense: tensed(
        "{person} {act2} while {act1}(ing)",
        "{person} {act2}(ed) while {act1}(ing)",
        "{person} will {act2} while {act1}(ing)"
    ),
    notes: "Reaches simultaneousMyeonseo. Same ㄹ-or-vowel split as conditionalMyeon.",
    slots: [
        subjectI(),
        topicMark("personParticle", "person"),
        namedAction("act1", ["verb_toCook", "verb_toExercise", "verb_toClean"], ["simultaneousMyeonseo"], {
            notes: "Clause one. Action only: on an adjective 면서 means 'both X and Y', a different English sentence.",
            learnerNote: "-(으)면서 is two things at once, by the same person. 음악을 들으면서 요리해요 - listening while cooking. The main clause is the one that matters; the 면서 clause is the background. Same 으 insertion rule as -(으)면.",
        }),
        namedAction("act2", ["speakCasual", "verb_toPlay"], NINE, {
            notes: "Clause two. Only this clause takes the rolled tense and speech level.",
        }),
    ],
});

twoClause({
    id: "whileICookedFriendPlayed",
    korean: "{person}{personParticle} {act1} {other}{otherParticle} {act2}",
    english: "While {person} {act1}, {other} {act2}",
    englishByTense: tensed(
        "While {person} {act1}, {other} {act2}",
        "While {person} {act1}, {other} {act2}(ed)",
        "While {person} {act1}, {other} will {act2}"
    ),
    notes: "Reaches duringNeunDongan. The only connector pattern here with two different subjects, which is what 동안 is for.",
    slots: [
        subjectI(),
        topicMark("personParticle", "person"),
        namedAction("act1", ["verb_toCook", "verb_toClean", "verb_toExercise"], ["duringNeunDongan"], {
            notes: "Clause one. Present attributive 는 plus 동안, so ㄹ drops: 놀다 would give 노는 동안.",
            learnerNote: "-는 동안 is 'during the time that', and unlike -(으)면서 the two clauses can have different subjects. 동안 is a noun meaning 'interval', so the verb takes the present attributive 는 in front of it whatever the actual tense.",
        }),
        subjectSomeoneElse("other", "The second clause needs a different person, or 동안 has nothing to contrast."),
        topicMark("otherParticle", "other"),
        namedAction("act2", ["verb_toPlay", "sleepCasual"], NINE, {
            notes: "Clause two. Only this clause takes the rolled tense and speech level.",
        }),
    ],
});

twoClause({
    id: "sinceIStartedYears",
    korean: "{person}{personParticle} {act1} {number} {counter} {become}",
    english: "It has been {number} {counter} since {person} started {act1}(ing)",
    englishByTense: tensed(
        "It has been {number} {counter} since {person} started {act1}(ing)",
        "It had been {number} {counter} since {person} started {act1}(ing)",
        "It will be {number} {counter} since {person} started {act1}(ing)"
    ),
    notes: "Reaches sinceEunJi. The definition stops at 배운 지 on purpose - the elapsed time and 되다 are the pattern's job, which is why this one has a Quantity, a Counter and a 되다 slot after the connector.",
    slots: [
        subjectI(),
        topicMark("personParticle", "person"),
        namedAction("act1", ["verb_toExercise", "verb_toCook", "verb_toPractice"], ["sinceEunJi"], {
            notes: "Clause one. Past attributive plus 지.",
            learnerNote: "-(으)ㄴ 지 measures elapsed time since something started, and it is almost always followed by a duration and 되다 or 지나다. The 지 is a bound noun, so it is spaced: 배운 지, never 배운지. Do not confuse it with the -지 in 먹지 않다.",
        }),
        slot({
            id: "number",
            category: "Quantity",
            role: "CountedQuantity",
            fallbackMorphemeId: "three_sino",
            requiredNumberSystem: "sino",
            minNumericValue: 1,
            maxNumericValue: 12,
            notes: "Sino numbers, so nativeCounterForm is deliberately absent: 년, 개월, 주일 and 일 all count with 일, 이, 삼 rather than 하나, 둘, 셋.",
        }),
        slot({
            id: "counter",
            category: "Counter",
            role: "CounterClassifier",
            allowedTags: ["time_counter"],
            fallbackMorphemeId: "counter_years",
            notes: "No linkedSlotId: there is no noun for the counter to agree with, only a duration. 년, 개월, 주일, 일.",
        }),
        namedAction("become", ["verb_toBecome"], NINE, {
            notes: "되다, the verb this construction always ends in. applyAEO contracts 되 + 어 to 돼, so the polite past is 됐어요.",
        }),
    ],
});

twoClause({
    id: "realizedWhileDoing",
    korean: "{person}{personParticle} {act1} {state}",
    english: "As {person} kept {act1}(ing), {person} found it {state}",
    englishByTense: tensed(
        "As {person} kept {act1}(ing), {person} found it {state}",
        "As {person} kept {act1}(ing), {person} found it {state}",
        "As {person} keep {act1}(ing), {person} will find it {state}"
    ),
    notes: "Reaches whileDoingRealization. A conjugation by kind but a connector by function: it sits on clause one and takes no ending.",
    slots: [
        subjectI("The English names {person} twice."),
        topicMark("personParticle", "person"),
        namedAction("act1", ["verb_toExercise", "verb_toCook", "verb_toRead"], ["whileDoingRealization"], {
            notes: "Clause one. 다 보니까 keeps the dictionary 다 and adds 보니까 after it.",
            learnerNote: "-다 보니까 is 'as I kept doing it, I came to see that'. It reports a realisation that arrived through repetition rather than at a single moment. The 보다 is the same auxiliary as in -아/어 보다, and 니까 is the reason connector.",
        }),
        stateSlot("state", "opinion", "opinion_interesting", NINE, {
            notes: "Clause two. Only this clause takes the rolled tense and speech level.",
        }),
    ],
});

/* ============================================================ quotatives */

add({
    id: "reportedState",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {state}",
    english: "{person} says they are {state}",
    englishByTense: tensed(
        "{person} says they are {state}",
        "{person} said they were {state}",
        "{person} will say they are {state}"
    ),
    tags: ["quotative"],
    notes: "Reaches quotedDescriptiveStatement. Adjectives only: a verb needs ㄴ/는다고 하다, which quotedActionPresentStatement already covers and reportedSpeech already drills.",
    slots: [
        subjectSomeoneElse(),
        topicMark("personParticle", "person"),
        stateSlot("state", "feeling", "feelTired", ["quotedDescriptiveStatement", ...NINE], {
            learnerNote: "-다고 하다 reports what someone said about a state. Adjectives keep their dictionary 다 in front of 고 - 피곤하다고 - while verbs change to ㄴ/는다고: 먹는다고 해요. That split is the whole difficulty of reported speech in Korean.",
        }),
    ],
});

add({
    id: "reportedJob",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {job} {sayVerb}",
    english: "{person} says they are a {job}",
    englishByTense: tensed(
        "{person} says they are a {job}",
        "{person} said they were a {job}",
        "{person} will say they are a {job}"
    ),
    tags: ["quotative"],
    notes: "Reaches quotedNounStatement. REQUIRES the patched definition in alteration-fixes.json: as shipped it appends 이라고 하다 to a noun, and the nine endings all test categoryIs Action/DescriptiveState, so on a Person slot nothing can conjugate that 하다 and the sentence ends 의사라고 하다. The patch drops the baked-in 하다 and this pattern supplies 말하다 as its own Action slot instead.",
    slots: [
        subjectSomeoneElse(),
        topicMark("personParticle", "person"),
        slot({
            id: "job",
            category: "Person",
            role: "Object",
            allowedTags: ["job"],
            blockedTags: ["honorable", "title"],
            fallbackMorphemeId: "job_doctor",
            alterationDefinitionIds: ["quotedNounStatement"],
            notes: "학생 -> 학생이라고, 의사 -> 의사라고. The batchim branch is what selects 이라고 over 라고.",
            learnerNote: "(이)라고 하다 quotes a noun. The 이 appears only after a batchim: 학생이라고, 의사라고. This is the same (이) that 이다 carries, and it is the reason 이라고 and 라고 look like two different endings when they are one.",
        }),
        namedAction("sayVerb", ["speakCasual"], NINE, {
            notes: "말하다, supplied by the pattern rather than baked into the definition, so the speech level and tense can vary.",
        }),
    ],
});

add({
    id: "reportedPastTrip",
    constructionType: "Location",
    korean: "{person}{personParticle} {place}{locationParticle} {motion}",
    english: "{person} says they went to the {place}",
    englishByTense: tensed(
        "{person} says they went to the {place}",
        "{person} said they had gone to the {place}",
        "{person} will say they went to the {place}"
    ),
    tags: ["quotative"],
    notes: "Reaches quotedPastStatement. Ends in 하다, so all nine land.",
    slots: [
        subjectSomeoneElse(),
        topicMark("personParticle", "person"),
        placeSlot(),
        locationMark("locationParticle", "place"),
        slot({
            id: "motion",
            category: "Action",
            role: "PredicateAction",
            allowedTags: ["verb_takes_destination"],
            blockedTags: ["honorable", ...BROKEN_IRREGULARS],
            fallbackMorphemeId: "verb_motion_toGo",
            alterationDefinitionIds: ["quotedPastStatement", ...NINE],
            notes: "Irregulars blocked: quotedPastStatement runs applyAEO then attaches ㅆ with no ㄷ or ㅂ branch, so 듣다 would give 듣었다고. No motion verb is affected today.",
            learnerNote: "았/었다고 하다 reports a past statement. The past marker goes inside the quote, not on 하다: 갔다고 해요 is 'he says he went', where 간다고 했어요 is 'he said he is going'. Getting those two the wrong way round is the classic mistake.",
        }),
    ],
});

add({
    id: "reportedFutureTrip",
    constructionType: "Location",
    korean: "{person}{personParticle} {place}{locationParticle} {motion}",
    english: "{person} says they will go to the {place}",
    englishByTense: tensed(
        "{person} says they will go to the {place}",
        "{person} said they would go to the {place}",
        "{person} will say they will go to the {place}"
    ),
    tags: ["quotative"],
    notes: "Reaches quotedFutureStatement. Ends in 하다, so all nine land.",
    slots: [
        subjectSomeoneElse(),
        topicMark("personParticle", "person"),
        placeSlot(),
        locationMark("locationParticle", "place"),
        slot({
            id: "motion",
            category: "Action",
            role: "PredicateAction",
            allowedTags: ["verb_takes_destination"],
            blockedTags: ["honorable", ...BROKEN_IRREGULARS],
            fallbackMorphemeId: "verb_motion_toGo",
            alterationDefinitionIds: ["quotedFutureStatement", ...NINE],
            notes: "Irregulars blocked: quotedFutureStatement has no ㄷ branch and would give 듣을 거라고.",
            learnerNote: "-(으)ㄹ 거라고 하다 reports a plan. It is 거예요 with the copula in quotative form: 거라고. Reporting someone's will rather than their plan uses 겠다고 하다 instead.",
        }),
    ],
});

add({
    id: "reportedQuestion",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {state}",
    english: "{person} asks whether I am {state}",
    englishByTense: tensed(
        "{person} asks whether I am {state}",
        "{person} asked whether I was {state}",
        "{person} will ask whether I am {state}"
    ),
    tags: ["quotative"],
    notes: "Reaches quotedQuestionNyago. Ends in 하다, so all nine land.",
    slots: [
        subjectSomeoneElse(),
        topicMark("personParticle", "person"),
        stateSlot("state", "feeling", "feelTired", ["quotedQuestionNyago", ...NINE], {
            learnerNote: "-냐고 하다 reports a question. 냐 is the plain interrogative ending, so this is literally 'said, is it?'. In speech 하다 is often replaced by 묻다: 피곤하냐고 물었어요.",
        }),
    ],
});

add({
    id: "reportedFormalQuestion",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {food}{subjParticle} {taste}",
    english: "{person} asks whether the {food} is {taste}",
    englishByTense: tensed(
        "{person} asks whether the {food} is {taste}",
        "{person} asked whether the {food} was {taste}",
        "{person} will ask whether the {food} is {taste}"
    ),
    tags: ["quotative", "food"],
    notes: "Reaches quotedQuestionEunyago. The taste slot names three adjectives by id because this definition appends 으냐고 unconditionally with no no-batchim branch: 피곤하다 would come out 피곤하으냐고. Only batchim-final, non-irregular adjectives are safe.",
    slots: [
        subjectSomeoneElse(),
        topicMark("personParticle", "person"),
        foodSlot(),
        subjectMark("subjParticle", "food", "The embedded clause takes 이/가 on its own subject."),
        slot({
            id: "taste",
            category: "DescriptiveState",
            role: "PredicateState",
            allowedMorphemeIds: ["tasty", "opinion_good", "opinion_interesting"],
            fallbackMorphemeId: "tasty",
            alterationDefinitionIds: ["quotedQuestionEunyago", ...NINE],
            notes: "맛있으냐고, 좋으냐고, 재미있으냐고. All three end in a batchim and carry no irregular tag.",
            learnerNote: "으냐고 하다 is the older, fuller form of 냐고 하다 and turns up in writing and in careful speech. The 으 appears after a batchim, exactly as it does in -(으)면 and -(으)세요. Modern spoken Korean has mostly collapsed both into 냐고.",
        }),
    ],
});

add({
    id: "reportedCommand",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {food}{objParticle} {verb}",
    english: "{person} tells me to {verb} the {food}",
    englishByTense: tensed(
        "{person} tells me to {verb} the {food}",
        "{person} told me to {verb} the {food}",
        "{person} will tell me to {verb} the {food}"
    ),
    tags: ["quotative"],
    notes: "Reaches quotedCommand. The verb pool names 먹다 and 만들다 by id because this definition's no-batchim rule attaches a ㄹ before 라고: 가다 comes out 갈라고 rather than 가라고. Batchim-final and ㄹ-final hosts take the other two rules and are correct.",
    slots: [
        subjectSomeoneElse(),
        topicMark("personParticle", "person"),
        foodSlot(),
        objectMark("objParticle", "food"),
        namedAction("verb", ["eatCasual", "verb_toMake"], ["quotedCommand", ...NINE], {
            notes: "먹으라고, 만들라고. Both correct. A no-batchim verb here would expose the 갈라고 bug.",
            learnerNote: "-(으)라고 하다 reports a command. The quoted form is the plain imperative -(으)라, not the polite -(으)세요, so 먹으라고 했어요 covers everything from 먹어 to 먹으십시오. Reporting a request done as a favour uses -아/어 달라고 하다 instead.",
        }),
    ],
});

add({
    id: "reportedSuggestion",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {food}{objParticle} {verb}",
    english: "{person} suggests we {verb} the {food}",
    englishByTense: tensed(
        "{person} suggests we {verb} the {food}",
        "{person} suggested we {verb} the {food}",
        "{person} will suggest we {verb} the {food}"
    ),
    tags: ["quotative", "food"],
    notes: "Reaches quotedSuggestion. 자 is consonant-initial, so every host is safe and one rule covers them all.",
    slots: [
        subjectSomeoneElse(),
        topicMark("personParticle", "person"),
        foodSlot(),
        objectMark("objParticle", "food"),
        namedAction("verb", ["eatCasual", "verb_toMake", "verb_toCook"], ["quotedSuggestion", ...NINE], {
            learnerNote: "-자고 하다 reports a suggestion. 자 is the casual 'let's' ending, so this quotes 먹자 however politely it was actually said. Korean has no separate polite form inside the quote.",
        }),
    ],
});

add({
    id: "reassertedFeeling",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {state}",
    english: "I said {person} am {state}",
    tags: ["spoken_ending"],
    notes: "Reaches reassertionDagoYo. Complete polite ender, listed alone.",
    slots: [
        subjectI(),
        topicMark("personParticle", "person"),
        stateSlot("state", "feeling", "feelTired", ["reassertionDagoYo"], {
            learnerNote: "-다고요 repeats something the listener missed or did not accept. It is the quotative -다고 with 요 stuck on and nothing after it, so it sounds like a sentence cut short - which is exactly the effect. It can read as impatient, so use it carefully.",
        }),
    ],
});

add({
    id: "reassertedJob",
    constructionType: "BasicStatement",
    korean: "{person}{personParticle} {job}",
    english: "I said I am a {job}",
    tags: ["spoken_ending"],
    notes: "Reaches reassertionRagoYo. The job pool names nine no-batchim nouns by id because this definition has a single unconditional rule that appends 라고요: a batchim-final noun such as 학생 comes out 학생라고요 rather than 학생이라고요.",
    slots: [
        subjectI(),
        topicMark("personParticle", "person"),
        slot({
            id: "job",
            category: "Person",
            role: "PredicateState",
            allowedMorphemeIds: [
                "job_doctor", "job_singer", "job_nurse", "job_chef", "job_lawyer",
                "job_reporter", "job_homeMaker", "job_hairDresser", "job_pharmacist",
            ],
            fallbackMorphemeId: "job_doctor",
            alterationDefinitionIds: ["reassertionRagoYo"],
            notes: "의사, 가수, 간호사, 요리사, 변호사, 기자, 주부, 미용사, 약사 - every one of them vowel-final, so plain 라고요 is correct.",
            learnerNote: "(이)라고요 repeats a noun the listener did not catch. It is the noun quotative (이)라고 with 요 on the end. After a batchim it needs the 이: 학생이라고요.",
        }),
    ],
});

add({
    id: "reassertedQuestion",
    constructionType: "BasicStatement",
    korean: "{food}{subjParticle} {taste}",
    english: "I am asking whether the {food} is {taste}",
    tags: ["food", "spoken_ending"],
    notes: "Reaches reassertionNyagoYo. Complete polite ender, listed alone.",
    slots: [
        foodSlot(),
        subjectMark("subjParticle", "food"),
        stateSlot("taste", "taste", "tasty", ["reassertionNyagoYo"], {
            learnerNote: "-냐고요 repeats a question the listener has not answered. Like -다고요 it is a quotative left hanging, and it carries the same edge of impatience - often the last thing said before a conversation goes wrong.",
        }),
    ],
});

/* ============================================================ negative copula */

add({
    id: "notThatJob",
    constructionType: "BasicStatement",
    korean: "{person_first}{particle_first}{person_other}{particle_other} {job}",
    english: "{person_first}{person_other} {am_lit}{is_lit} not a {job}",
    englishByTense: tensed(
        "{person_first}{person_other} {am_lit}{is_lit} not a {job}",
        "{person_first}{person_other} {was_lit} not a {job}",
        "{person_first}{person_other} will not be a {job}"
    ),
    tags: ["negation"],
    notes: "Reaches all nine copulaNegative definitions from one slot: they form a complete speechLevel x tense set, so every roll lands exactly one of them. No particle slot in front of the job - 이/가 is baked into each definition, exactly as copulaFormalFuture bakes in 이/가 될 겁니다. The subject is split in two the way jobIntroduction splits it, so the English can say 'I am not' and 'friend is not' rather than 'I is not'.",
    slots: [
        slot({
            id: "person_first",
            category: "Person",
            role: "Subject",
            isRequired: false,
            chanceToInclude: 0.5,
            allowedTags: ["I"],
            fallbackMorphemeId: "IPolite",
            notes: "Optional. When it drops, person_other takes over - the pair yields exactly one subject every time.",
        }),
        topicMark("particle_first", "person_first"),
        slot({
            id: "person_other",
            category: "Person",
            role: "Subject",
            allowedTags: ["singular"],
            blockedTags: ["I", "job", "title", "honorable"],
            excludedBySlotId: "person_first",
            fallbackMorphemeId: "friend",
        }),
        topicMark("particle_other", "person_other"),
        slot({
            id: "job",
            category: "Person",
            role: "PredicateState",
            allowedTags: ["job"],
            blockedTags: ["honorable", "title"],
            fallbackMorphemeId: "job_doctor",
            alterationDefinitionIds: NEGATIVE_COPULA,
            notes: "Nine definitions, one bucket, one winner per roll. This is the lesson jobIntroduction learned the hard way: an incomplete set leaves some rolls with nothing to apply.",
            learnerNote: "아니다 is the negative of 이다, and it is the one adjective-like word that takes 이/가 on the noun rather than 은/는: 의사가 아니에요, never 의사는 아니에요 unless you mean 'not a doctor, though'. It also conjugates as an adjective, which is why the past is 아니었어요 and not 아녔어요.",
        }),
        slot({
            id: "am_lit",
            kind: "literal",
            requiresSlotId: "person_first",
            literalEnglish: "am",
        }),
        slot({
            id: "is_lit",
            kind: "literal",
            excludedBySlotId: "person_first",
            literalEnglish: "is",
        }),
        slot({
            id: "was_lit",
            kind: "literal",
            literalEnglish: "was",
            notes: "English only, and 'was' covers both persons, so this one needs no gating.",
        }),
    ],
});

/* ---------------------------------------------------------------- output */

const transfer = {
    learnkrEngineTransfer: 1,
    exportedAt: new Date().toISOString(),
    sections: ["patterns", "generationProfiles", "configLists.tags"],
    patterns,
    generationProfiles: [
        {
            id: "nearMissPast",
            kind: "custom",
            variants: {
                tense: ["past"],
                speechLevel: ["casual", "polite", "formal"],
            },
            blockedFormalities: [],
            preferredNaturalnessTags: [],
            blockedNaturalnessTags: [],
            preferredTags: [],
            blockedTags: [],
            preferredCategories: [],
            blockedCategories: [],
            preferredPatternTags: ["past_only"],
            blockedPatternTags: [],
            preferredConstructionTypes: [],
            blockedConstructionTypes: [],
            weightBoost: 1,
            isEnabled: true,
            notes: "Pins tense:past for the patterns that only work in the past. Today that is nearlyDidIt alone: -(으)ㄹ 뻔했다 has no present or future, so a present roll finds nothing in the speechLevel+tense bucket and renders 놀 뻔하다. The existing pastRecall profile also pins past and will pick this pattern up; this one exists so the past-only patterns can be drilled on their own.",
        },
    ],
    configLists: {
        tags: ["construction_plan", "construction_attempt", "construction_change", "past_only"],
    },
};

writeFileSync("coverage-patterns.json", `${JSON.stringify(transfer, null, 2)}\n`);

const reached = new Set();

for (const pattern of patterns) {
    for (const item of pattern.slots) {
        for (const id of item.alterationDefinitionIds) {
            reached.add(id);
        }
    }
}

console.log(`Wrote coverage-patterns.json: ${patterns.length} patterns, ${reached.size} distinct alteration ids named.`);
