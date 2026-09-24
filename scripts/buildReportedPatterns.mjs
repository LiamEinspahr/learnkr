/* Builds reported-patterns.json: the nine reported-speech patterns in two families, generated from
one spec each so the pair can never drift apart.

  reportedX     - 피곤하다고 해요        | 피곤하지 않다고 해요        (content flips at 0.5)
  reportedNOTX  - 피곤하다고 안 해요     | 피곤하지 않다고 안 해요     (saying always negated)

Source of truth is the 2026-09-24 engine export: pools, notes and English are carried over from
it, with the fixes listed in each pattern's notes.

Structure, shared by both families:

  - The quote is a marker-only definition (다고, 냐고, 라고...) and 하다 is its own {sayVerb}
    slot, the arrangement reportedJob already used. For a positive quote this renders exactly what
    the old one-slot definitions did - 피곤하다고 + 해요 - but it gives 안 somewhere to sit.
  - The content flip is the topicInterest trick: {x_pos} optional at 0.5, {x_neg} required and
    excluded by it. The negative chain runs 지 않다 (지 말다 for commands and suggestions) before
    the marker. English literals are gated on the same pair.

requestRelayed and statedIntention get the same rebuild (marker-only quote, split 하다, content
flip) but no NOT twin yet - set their families to ["regular", "not"] to generate one.

IMPORT: the nine reportedX ids, requestRelayed and statedIntention already exist and the transfer
merge skips existing ids, so delete those eleven patterns first. Afterwards ten old definitions are
unused and can be deleted too: quotedDescriptiveStatement, quotedPastStatement,
quotedFutureStatement, quotedQuestionNyago, quotedQuestionEunyago, quotedCommand, quotedSuggestion,
quotedActionPresentStatement, quotedRequest, quotedIntentionWill.

Usage:
  node scripts/buildReportedPatterns.mjs
*/

import { writeFileSync } from "node:fs";

/* ------------------------------------------------ slot builders */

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

const literal = (id, english, requiresSlotId) => slot({
    id,
    kind: "literal",
    literalEnglish: english,
    requiresSlotId,
});

const NINE_ENDINGS = [
    "casualPresent", "politePresent", "formalPresent",
    "casualPast", "politePast", "formalPast",
    "casualFutureSelf", "politeFutureSelf", "formalFuture",
];

const thirdPerson = () => slot({
    id: "person",
    category: "Person",
    role: "Subject",
    allowedTags: ["singular"],
    blockedTags: ["I", "job", "title", "honorable", "person_counter"],
    fallbackMorphemeId: "friend",
    notes: "I blocked: this sentence reports someone other than the speaker. person_counter drops the generic 사람, which renders as 'person says'.",
});

const topicParticle = () => slot({
    id: "personParticle",
    category: "Particle",
    role: "ParticleMarker",
    allowedMorphemeIds: ["particle_topic"],
    linkedSlotId: "person",
    fallbackMorphemeId: "particle_topic",
    alterationDefinitionIds: ["topicParticle"],
});

const sayNeg = () => slot({
    id: "sayNeg",
    category: "Particle",
    role: "ParticleMarker",
    allowedMorphemeIds: ["negation_an"],
    fallbackMorphemeId: "negation_an",
    alterationDefinitionIds: ["shortNegationAn"],
    notes: "Always present - this is what makes it a reportedNOT pattern. No linkedSlotId: the verb it negates comes after it.",
});

const sayVerb = (learnerNote) => slot({
    id: "sayVerb",
    category: "Action",
    role: "PredicateAction",
    allowedMorphemeIds: ["verb_toDo"],
    fallbackMorphemeId: "verb_toDo",
    alterationDefinitionIds: NINE_ENDINGS,
    notes: "The reporting 하다, split out of the quote. Only this slot takes the rolled tense and speech level - which is when the saying happened.",
    learnerNote,
});

const contentPair = ({ id, base, posChain, negChain, negNote }) => [
    slot({
        ...base,
        id: `${id}_pos`,
        isRequired: false,
        chanceToInclude: 0.5,
        alterationDefinitionIds: posChain,
        notes: "Positive content. Optional at 0.5 - when it drops, the _neg twin takes over.",
    }),
    slot({
        ...base,
        id: `${id}_neg`,
        excludedBySlotId: `${id}_pos`,
        alterationDefinitionIds: negChain,
        notes: "Negated content. Required, but excluded whenever the _pos twin rolled in.",
        learnerNote: negNote,
    }),
];

/* ------------------------------------------------ shared pools */

/* True adjectives only. The export's feeling tag also carries 화가 나다, 스트레스를 받다 and
헷갈리다 - verbs in a DescriptiveState category - so 다고 gave 화가 나다고 where Korean says 난다고.
그저 그렇다 is left out because "not so-so" is not something anyone reports. */
const feeling = {
    category: "DescriptiveState",
    role: "PredicateState",
    allowedMorphemeIds: [
        "feelTired", "feelBored", "feelHappy", "feelLonely", "feelJoyful",
        "feelShy", "feelCurious", "weatherCold", "weatherHot",
    ],
    fallbackMorphemeId: "feelTired",
};

const place = () => slot({
    id: "place",
    category: "LocationDirection",
    role: "Location",
    allowedTags: ["location"],
    blockedTags: ["country"],
    fallbackMorphemeId: "location_town",
    notes: "country blocked: the English says 'to the {place}', and 'to the Vietnam' is wrong.",
});

const placeParticle = () => slot({
    id: "locationParticle",
    category: "Particle",
    role: "ParticleMarker",
    allowedMorphemeIds: ["particle_location"],
    linkedSlotId: "place",
    requiresSlotId: "place",
    fallbackMorphemeId: "particle_location",
    alterationDefinitionIds: ["locationParticle"],
});

/* 가다 only. The English hardcodes go/went; the export's verb_takes_destination pool let 오다,
도착하다 and 들어가다 through under an English 'went'. */
const goVerb = {
    category: "Action",
    role: "PredicateAction",
    allowedMorphemeIds: ["verb_motion_toGo"],
    fallbackMorphemeId: "verb_motion_toGo",
};

const food = () => slot({
    id: "food",
    category: "Food",
    role: "Object",
    allowedTags: ["eatable"],
    fallbackMorphemeId: "bibimbap",
});

const foodParticle = (id, definitionId, morphemeId) => slot({
    id,
    category: "Particle",
    role: "ParticleMarker",
    allowedMorphemeIds: [morphemeId],
    linkedSlotId: "food",
    fallbackMorphemeId: morphemeId,
    alterationDefinitionIds: [definitionId],
});

/* No 요리하다: it does not take a dish as its object (김밥을 요리하다), so it is out of every
food-object pool since the 2026-09-24 grammar run. */
const foodVerb = {
    category: "Action",
    role: "PredicateAction",
    allowedMorphemeIds: ["eatCasual", "verb_toMake"],
    fallbackMorphemeId: "eatCasual",
};

/* English reporting verbs, per tense. */
const SAY = {
    regular: { present: "says", past: "said", future: "will say" },
    not: { present: "doesn't say", past: "didn't say", future: "won't say" },
};
const ASK = {
    regular: { present: "asks", past: "asked", future: "will ask" },
    not: { present: "doesn't ask", past: "didn't ask", future: "won't ask" },
};
const TELL = {
    regular: { present: "tells me", past: "told me", future: "will tell me" },
    not: { present: "doesn't tell me", past: "didn't tell me", future: "won't tell me" },
};
const SUGGEST = {
    regular: { present: "suggests we", past: "suggested we", future: "will suggest we" },
    not: { present: "doesn't suggest we", past: "didn't suggest we", future: "won't suggest we" },
};
const ASK_ME = {
    regular: { present: "asks me", past: "asked me", future: "will ask me" },
    not: { present: "doesn't ask me", past: "didn't ask me", future: "won't ask me" },
};

/* ------------------------------------------------ specs

english: the part after the reporting verb, per tense. It is the same in both families - only the
reporting verb changes. */

const specs = [
    {
        name: "Speech",
        tags: ["quotative"],
        content: {
            id: "activity",
            base: {
                category: "Action",
                role: "PredicateAction",
                allowedTags: ["verb_intransitive"],
                blockedTags: ["verb_motion", "honorable", "verb_speech"],
                fallbackMorphemeId: "verb_toExercise",
            },
            posChain: ["quotedActionPresentMarker"],
            negChain: ["negationJiAnta", "quotedActionPresentMarker"],
            negNote: "The quote itself is negative: 운동하지 않는다고, \"that they don't exercise\". 않다 conjugates like the verb it negates, so it takes 는다고 here. In speech it's 운동 안 한대요.",
        },
        verbs: SAY,
        english: {
            present: "they {dont_lit} {activity_pos}{activity_neg}",
            past: "they {dont_lit} {activity_pos}{activity_neg}",
            future: "they {dont_lit} {activity_pos}{activity_neg}",
        },
        literals: [["dont_lit", "don't", "neg"]],
        regularNote: "Relaying what someone said, neutrally. 운동한다고 해요 is \"they say they exercise\". In speech it contracts to 운동한대요, which is what you'll actually hear. The past 했어요 marks a specific conversation.",
        notNote: "운동한다고 안 했어요 is \"they never said they exercise\". It denies the claim was ever made, often to correct a rumour.",
        example: "친구는 운동한다고 해요 / 운동하지 않는다고 해요",
    },
    {
        name: "State",
        tags: ["quotative"],
        content: {
            id: "state",
            base: feeling,
            posChain: ["quotedDescriptiveMarker"],
            negChain: ["negationJiAnta", "quotedDescriptiveMarker"],
            negNote: "The quote itself is negative: 피곤하지 않다고, \"that they're not tired\". In casual speech 안 피곤하다고 is just as common, and it contracts to 안 피곤하대요.",
        },
        verbs: SAY,
        english: {
            present: "they {are_lit}{arent_lit} {state_pos}{state_neg}",
            past: "they {were_lit}{werent_lit} {state_pos}{state_neg}",
            future: "they {are_lit}{arent_lit} {state_pos}{state_neg}",
        },
        literals: [["are_lit", "are", "pos"], ["arent_lit", "aren't", "neg"], ["were_lit", "were", "pos"], ["werent_lit", "weren't", "neg"]],
        regularNote: "Passing on how someone said they feel: 피곤하대요, \"they say they're tired\". It keeps you neutral, reporting rather than claiming to know their feelings, which Korean prefers.",
        notNote: "안 goes on the saying, not the feeling: 피곤하다고 안 했어요 is \"they never said they were tired\". It's usually a correction of someone who got it wrong. 안 has to sit between the quote and 하다, never in front of the quote.",
        example: "친구는 피곤하다고 해요 / 피곤하지 않다고 해요",
    },
    {
        name: "Job",
        tags: ["quotative"],
        content: {
            id: "job",
            base: {
                category: "Person",
                role: "Object",
                allowedTags: ["job"],
                blockedTags: ["honorable", "title"],
                fallbackMorphemeId: "job_doctor",
            },
            posChain: ["quotedNounStatement"],
            negChain: ["quotedNounNegativeMarker"],
            negNote: "A noun is negated with 아니다, which takes 이/가: 의사가 아니라고, 학생이 아니라고. That 이 is the subject particle, not the 이 of 이라고 in the positive quote. In speech it's 의사가 아니래요.",
        },
        verbs: SAY,
        english: {
            present: "they {are_lit}{arent_lit} (a) {job_pos}{job_neg}",
            past: "they {were_lit}{werent_lit} (a) {job_pos}{job_neg}",
            future: "they {are_lit}{arent_lit} (a) {job_pos}{job_neg}",
        },
        literals: [["are_lit", "are", "pos"], ["arent_lit", "aren't", "neg"], ["were_lit", "were", "pos"], ["werent_lit", "weren't", "neg"]],
        regularNote: "Passing on what someone said they are. 라고 해요 is the neutral reporting form, and in speech it's 의사래요. 말하다 would sound like you're dwelling on the act of saying. The same frame also means \"is called\": 이름이 민수라고 해요.",
        notNote: "의사라고 안 했어요 is \"they never said they were a doctor\", a correction. The same frame covers names: 민수라고 안 했어요 means \"I didn't say Minsu\".",
        example: "친구는 의사라고 해요 / 의사가 아니라고 해요",
        extraNotes: "English says (a): a hardcoded 'a' gave 'a engineer'.",
    },
    {
        name: "PastTrip",
        constructionType: "Location",
        tags: ["quotative"],
        pre: { korean: "{place}{locationParticle} ", slots: () => [place(), placeParticle()] },
        content: {
            id: "motion",
            base: goVerb,
            posChain: ["quotedPastMarker"],
            negChain: ["negationJiAnta", "quotedPastMarker"],
            negNote: "The past sits inside the negative quote: 가지 않았다고, \"that they didn't go\". In speech it's usually 안 갔다고, or 안 갔대요.",
        },
        verbs: SAY,
        english: {
            present: "they {went_lit}{didntGo_lit} to the {place}",
            past: "they {hadGone_lit}{hadntGone_lit} to the {place}",
            future: "they {went_lit}{didntGo_lit} to the {place}",
        },
        literals: [["went_lit", "went", "pos"], ["didntGo_lit", "didn't go", "neg"], ["hadGone_lit", "had gone", "pos"], ["hadntGone_lit", "hadn't gone", "neg"]],
        regularNote: "The past sits inside the quote: 갔다고 해요, \"they say they went\". It's everyday news-relaying. In speech it's 갔대요, often with a hint of \"apparently\".",
        notNote: "갔다고 안 했어요 is \"they never said they went\". It often clears up a misunderstanding: they said they wanted to go, or planned to, but never that they went.",
        example: "친구는 극장에 갔다고 해요 / 가지 않았다고 해요",
        extraNotes: "Motion pinned to 가다 because the English hardcodes went.",
    },
    {
        name: "FutureTrip",
        constructionType: "Location",
        tags: ["quotative"],
        pre: { korean: "{place}{locationParticle} ", slots: () => [place(), placeParticle()] },
        content: {
            id: "motion",
            base: goVerb,
            posChain: ["quotedFutureMarker"],
            negChain: ["negationJiAnta", "quotedFutureMarker"],
            negNote: "The quote is a negative plan: 가지 않을 거라고, \"that they won't go\". In speech it's 안 갈 거라고, or 안 갈 거래요.",
        },
        verbs: SAY,
        english: {
            present: "they {willGo_lit}{wontGo_lit} to the {place}",
            past: "they {wouldGo_lit}{wouldntGo_lit} to the {place}",
            future: "they {willGo_lit}{wontGo_lit} to the {place}",
        },
        literals: [["willGo_lit", "will go", "pos"], ["wontGo_lit", "won't go", "neg"], ["wouldGo_lit", "would go", "pos"], ["wouldntGo_lit", "wouldn't go", "neg"]],
        regularNote: "Reports someone's plan: 갈 거라고 했어요. It's neutral and factual. In speech it's 갈 거래요, and it sounds like passing on a schedule.",
        notNote: "갈 거라고 안 했어요 is \"they never said they would go\": no promise was made, so don't count on them.",
        example: "친구는 집에 갈 거라고 해요 / 가지 않을 거라고 해요",
        extraNotes: "Motion pinned to 가다 because the English hardcodes go.",
    },
    {
        name: "Question",
        tags: ["quotative"],
        content: {
            id: "state",
            base: feeling,
            posChain: ["quotedQuestionMarker"],
            negChain: ["negationJiAnta", "quotedQuestionMarker"],
            negNote: "피곤하지 않냐고 reports \"aren't you tired?\", a caring question that expects a yes. In speech it's 안 피곤하냐고.",
        },
        verbs: ASK,
        english: {
            present: "if I {am_lit}{amNot_lit} {state_pos}{state_neg}",
            past: "if I {was_lit}{wasNot_lit} {state_pos}{state_neg}",
            future: "if I {am_lit}{amNot_lit} {state_pos}{state_neg}",
        },
        literals: [["am_lit", "am", "pos"], ["amNot_lit", "am not", "neg"], ["was_lit", "was", "pos"], ["wasNot_lit", "wasn't", "neg"]],
        regularNote: "Reports a question someone asked: 피곤하냐고 물어봤어요. It's plain retelling, often of a caring question. In speech it's 피곤하냬요.",
        notNote: "피곤하냐고 안 했어요 is \"they never asked if I was tired\", often a complaint that nobody checked on you. With questions, 물어보다 is more natural than 하다: 피곤하냐고 안 물어봤어요.",
        example: "친구는 피곤하냐고 해요 / 피곤하지 않냐고 해요",
    },
    {
        name: "FormalQuestion",
        tags: ["quotative", "food"],
        pre: { korean: "{food}{subjParticle} ", slots: () => [food(), foodParticle("subjParticle", "subjectParticle", "particle_subject")] },
        content: {
            id: "taste",
            base: {
                category: "DescriptiveState",
                role: "PredicateState",
                allowedMorphemeIds: ["tasty", "opinion_good"],
                fallbackMorphemeId: "tasty",
            },
            posChain: ["quotedFormalQuestionMarker"],
            negChain: ["negationJiAnta", "quotedFormalQuestionMarker"],
            negNote: "맛있지 않으냐고, \"isn't it tasty?\", is the older, fuller shape. Everyday speech says 맛있지 않냐고 or just 안 맛있냐고.",
        },
        verbs: ASK,
        english: {
            present: "whether the {food} {is_lit}{isnt_lit} {taste_pos}{taste_neg}",
            past: "whether the {food} {was_lit}{wasnt_lit} {taste_pos}{taste_neg}",
            future: "whether the {food} {is_lit}{isnt_lit} {taste_pos}{taste_neg}",
        },
        literals: [["is_lit", "is", "pos"], ["isnt_lit", "isn't", "neg"], ["was_lit", "was", "pos"], ["wasnt_lit", "wasn't", "neg"]],
        regularNote: "The older, fuller form: 맛있느냐고, 좋으냐고. It turns up in writing, careful speech and older speakers. Everyday speech has collapsed it into 맛있냐고. It sounds a touch formal or literary.",
        notNote: "Negating the reporting verb, 맛있느냐고 안 했어요, is a precise correction: \"I never asked whether it was tasty\". The full 느냐고/으냐고 forms belong to writing and careful speech.",
        example: "친구는 김밥이 맛있느냐고 해요 / 맛있지 않으냐고 해요",
        extraNotes: "quotedFormalQuestionMarker gives 있다/없다 느냐고; the old quotedQuestionEunyago appended 으냐고 unconditionally and gave 맛있으냐고. 재미있다 is dropped: whether food is interesting is not a question anyone reports.",
    },
    {
        name: "Command",
        tags: ["quotative"],
        pre: { korean: "{food}{objParticle} ", slots: () => [food(), foodParticle("objParticle", "objectParticle", "particle_object")] },
        content: {
            id: "verb",
            base: foodVerb,
            posChain: ["quotedCommandMarker"],
            negChain: ["prohibitionBase", "quotedCommandMarker"],
            negNote: "A negative command is quoted with 지 말라고, never 지 않으라고: 먹지 말라고 is \"not to eat it\". 말다 is the verb Korean uses for \"don't\" in commands and suggestions. In speech it's 먹지 말래요.",
        },
        verbs: TELL,
        english: {
            present: "{not_lit} to {verb_pos}{verb_neg} the {food}",
            past: "{not_lit} to {verb_pos}{verb_neg} the {food}",
            future: "{not_lit} to {verb_pos}{verb_neg} the {food}",
        },
        literals: [["not_lit", "not", "neg"]],
        regularNote: "Reports an instruction: 먹으라고 했어요, \"they told me to eat\". The quote always uses the plain command form, however politely it was said. In speech it's 먹으래요, often with a hint of \"so I have to\".",
        notNote: "먹으라고 안 했어요 is the classic \"I never told you to eat it\", said when someone blames you for their choice.",
        example: "친구는 김밥을 먹으라고 해요 / 먹지 말라고 해요",
        extraNotes: "quotedCommandMarker fixes the no-batchim rule (가라고, not 갈라고).",
    },
    {
        name: "Suggestion",
        tags: ["quotative", "food"],
        pre: { korean: "{food}{objParticle} ", slots: () => [food(), foodParticle("objParticle", "objectParticle", "particle_object")] },
        content: {
            id: "verb",
            base: foodVerb,
            posChain: ["quotedSuggestionMarker"],
            negChain: ["prohibitionBase", "quotedSuggestionMarker"],
            negNote: "\"Let's not\" is 지 말자, so the quote is 먹지 말자고. Like commands, suggestions take 말다, not 않다. In speech it's 먹지 말재요.",
        },
        verbs: SUGGEST,
        english: {
            present: "{not_lit} {verb_pos}{verb_neg} the {food}",
            past: "{not_lit} {verb_pos}{verb_neg} the {food}",
            future: "{not_lit} {verb_pos}{verb_neg} the {food}",
        },
        literals: [["not_lit", "not", "neg"]],
        regularNote: "Reports a \"let's\": 먹자고 했어요. It sounds friendly and inclusive, relaying an invitation. In speech it's 먹재요.",
        notNote: "먹자고 안 했어요 is \"they never suggested we eat it\": the idea wasn't theirs.",
        example: "친구는 김밥을 먹자고 해요 / 먹지 말자고 해요",
    },
    {
        name: "Request",
        ids: { regular: "requestRelayed", not: "requestRelayedNOT" },
        families: ["regular"],
        tags: ["quotative"],
        pre: { korean: "{food}{objParticle} ", slots: () => [food(), foodParticle("objParticle", "objectParticle", "particle_object")] },
        content: {
            id: "verb",
            base: {
                category: "Action",
                role: "PredicateAction",
                allowedMorphemeIds: ["verb_toMake"],
                fallbackMorphemeId: "verb_toMake",
            },
            posChain: ["quotedRequestMarker"],
            negChain: ["prohibitionBase", "quotedRequestMarker"],
            negNote: "Asking someone not to do something is 지 말아 달라고: 만들지 말아 달라고, \"they asked me not to make it\". Like commands, requests take 말다, never 않다. In speech it's 만들지 말아 달래요.",
        },
        verbs: ASK_ME,
        english: {
            present: "{not_lit} to {verb_pos}{verb_neg} the {food}",
            past: "{not_lit} to {verb_pos}{verb_neg} the {food}",
            future: "{not_lit} to {verb_pos}{verb_neg} the {food}",
        },
        literals: [["not_lit", "not", "neg"]],
        regularNote: "Reports a favour someone asked for themselves: 만들어 달라고 했어요. It often explains why you're doing something: \"they asked me to\". In speech it's 만들어 달래요.",
        notNote: "만들어 달라고 안 했어요 is \"they never asked me to make it\", usually said when the favour turns out to be unwanted.",
        example: "친구는 김밥을 만들어 달라고 해요 / 만들지 말아 달라고 해요",
    },
    {
        name: "Intention",
        ids: { regular: "statedIntention", not: "statedIntentionNOT" },
        families: ["regular"],
        tags: ["quotative"],
        content: {
            id: "activity",
            base: {
                category: "Action",
                role: "PredicateAction",
                allowedTags: ["verb_intransitive"],
                blockedTags: [
                    "verb_motion", "honorable", "verb_speech",
                    "digeut_irregular", "bieup_irregular", "hieut_irregular", "reu_irregular",
                ],
                fallbackMorphemeId: "verb_toExercise",
            },
            posChain: ["quotedIntentionMarker"],
            negChain: ["negationJiAnta", "quotedIntentionMarker"],
            negNote: "The quote is a refusal or a resolution: 운동하지 않겠다고, \"that they won't exercise\". It sounds firm, like a vow. In speech the short form is common: 운동 안 하겠대요.",
        },
        verbs: SAY,
        english: {
            present: "they {will_lit}{wont_lit} {activity_pos}{activity_neg}",
            past: "they {would_lit}{wouldnt_lit} {activity_pos}{activity_neg}",
            future: "they {will_lit}{wont_lit} {activity_pos}{activity_neg}",
        },
        literals: [["will_lit", "will", "pos"], ["wont_lit", "won't", "neg"], ["would_lit", "would", "pos"], ["wouldnt_lit", "wouldn't", "neg"]],
        regularNote: "Reports someone declaring their will, so they come across as volunteering or promising: \"they said they'd do it\". In speech it's 하겠대요. 할 거라고 했어요 only reports a plan and carries no sense of commitment.",
        notNote: "운동하겠다고 안 했어요 is \"they never said they'd exercise\": no promise was made, so don't hold them to it.",
        example: "친구는 운동하겠다고 해요 / 운동하지 않겠다고 해요",
    },
];

/* ------------------------------------------------ expand specs into both families */

const idsOf = (spec) => spec.ids ?? { regular: `reported${spec.name}`, not: `reportedNOT${spec.name}` };
const familiesOf = (spec) => spec.families ?? ["regular", "not"];

function buildPattern(spec, family) {
    const isNot = family === "not";
    const ids = idsOf(spec);
    const hasTwin = familiesOf(spec).length > 1;
    const contentId = spec.content.id;
    const verbs = spec.verbs[family];

    const english = (tense) => `{person} ${verbs[tense]} ${spec.english[tense]}`;

    const slots = [
        thirdPerson(),
        topicParticle(),
        ...(spec.pre?.slots() ?? []),
        ...contentPair(spec.content),
        ...(isNot ? [sayNeg()] : []),
        sayVerb(isNot ? spec.notNote : spec.regularNote),
        ...spec.literals.map(([id, text, polarity]) => literal(id, text, `${contentId}_${polarity}`)),
    ];

    const koreanTemplate =
        `{person}{personParticle} ${spec.pre?.korean ?? ""}{${contentId}_pos}{${contentId}_neg}` +
        `${isNot ? " {sayNeg}" : ""} {sayVerb}`;

    const exampleForFamily = isNot
        ? spec.example.replace(/해요/g, "안 해요")
        : spec.example;

    return {
        id: ids[family],
        constructionType: spec.constructionType ?? "BasicStatement",
        koreanTemplate,
        englishTemplate: english("present"),
        englishTemplatesByVariant: {
            "tense:present": english("present"),
            "tense:past": english("past"),
            "tense:future": english("future"),
        },
        slots,
        isEnabled: true,
        tags: isNot ? [...spec.tags, "negation"] : spec.tags,
        notes: [
            `${exampleForFamily}.`,
            isNot
                ? `Negated twin of ${ids.regular}: the reporting verb always takes 안, and the content flips at 0.5 as well.`
                : `Content flips at 0.5.${hasTwin ? ` Twin of ${ids.not}, which negates the reporting verb.` : ""}`,
            "Quote marker and 하다 are separate slots; a positive quote renders exactly as the old one-slot definition did.",
            spec.extraNotes ?? "",
        ].filter((part) => part !== "").join(" "),
        naturalnessTags: [],
    };
}

const patterns = ["regular", "not"].flatMap((family) => specs
    .filter((spec) => familiesOf(spec).includes(family))
    .map((spec) => buildPattern(spec, family)));

/* ------------------------------------------------ marker definitions

Each is its quotative twin with 하다 removed. Irregular rules are carried wherever the marker
starts with a vowel, so the definitions are safe on wider pools later. */

const ACT_DESC = ["Action", "DescriptiveState"];
const NOUNS = ["Drink", "Food", "Object", "Person", "LocationDirection", "Quantity", "Counter"];

const c = {
    category: (values) => ({ type: "categoryIs", target: "currentSlot", values }),
    tag: (value) => ({ type: "hasTag", target: "currentSlot", value }),
    batchimIs: (values) => ({ type: "finalBatchimIs", target: "currentSlot", values }),
    hasBatchim: (value) => ({ type: "hasBatchim", target: "currentSlot", value }),
    endsWith: (values) => ({ type: "baseEndsWith", target: "currentSlot", values }),
};

const o = {
    dropDa: () => ({ type: "removeEnding", target: "currentSlot", value: "다" }),
    append: (value) => ({ type: "append", target: "currentSlot", value }),
    attach: (value) => ({ type: "attachFinalConsonant", target: "currentSlot", value }),
    dropBatchim: (value) => ({ type: "removeFinalBatchim", target: "currentSlot", value }),
    swapBatchim: (from, to) => ({ type: "replaceFinalBatchim", target: "currentSlot", from, to }),
    aeo: (suffix) => ({ type: "applyAEO", target: "currentSlot", suffix }),
    replaceEnding: (from, to) => ({ type: "replaceEnding", target: "currentSlot", from, to }),
};

const rule = (id, priority, conditions, operations, notes) => ({ id, priority, conditions, operations, notes });

const definition = (fields) => ({
    kind: "quotative",
    canChangeHostWord: true,
    ...fields,
});

const alterationDefinitions = [
    definition({
        id: "quotedActionPresentMarker",
        label: "Action Statement Quotative Marker",
        korean: "ㄴ/는다고",
        notes: "quotedActionPresentStatement without 하다. 운동하다 -> 운동한다고, 놀다 -> 논다고, 먹다 -> 먹는다고, 운동하지 않다 -> 운동하지 않는다고.",
        rules: [
            rule("rieul-batchim", 10, [c.category(["Action"]), c.batchimIs(["ㄹ"])],
                [o.dropDa(), o.dropBatchim("ㄹ"), o.attach("ㄴ"), o.append("다고")], "놀다 -> 논다고"),
            rule("no-batchim", 20, [c.category(["Action"]), c.hasBatchim(false)],
                [o.dropDa(), o.attach("ㄴ"), o.append("다고")], "운동하다 -> 운동한다고"),
            rule("has-batchim", 30, [c.category(["Action"]), c.hasBatchim(true)],
                [o.dropDa(), o.append("는다고")], "먹다 -> 먹는다고, 운동하지 않다 -> 운동하지 않는다고"),
        ],
    }),

    definition({
        id: "quotedDescriptiveMarker",
        label: "Statement Quotative Marker",
        korean: "다고",
        notes: "quotedDescriptiveStatement without 하다: 피곤하다 -> 피곤하다고, 피곤하지 않다 -> 피곤하지 않다고.",
        rules: [
            rule("default", 100, [c.category(["DescriptiveState"])], [o.dropDa(), o.append("다고")], "피곤하다 -> 피곤하다고"),
        ],
    }),

    definition({
        id: "quotedPastMarker",
        label: "Past Statement Quotative Marker",
        korean: "았/었다고",
        notes: "quotedPastStatement without 하다, plus the irregular rules the original lacks. 가다 -> 갔다고, 가지 않다 -> 가지 않았다고.",
        rules: [
            rule("hieut-irregular", 4, [c.category(ACT_DESC), c.tag("hieut_irregular"), c.batchimIs(["ㅎ"])],
                [o.dropDa(), o.dropBatchim("ㅎ"), o.replaceEnding("러", "래"), o.attach("ㅆ"), o.append("다고")], "그렇다 -> 그랬다고"),
            rule("digeut-irregular", 10, [c.category(ACT_DESC), c.tag("digeut_irregular"), c.batchimIs(["ㄷ"])],
                [o.dropDa(), o.swapBatchim("ㄷ", "ㄹ"), o.aeo(""), o.attach("ㅆ"), o.append("다고")], "듣다 -> 들었다고"),
            rule("bieup-irregular", 20, [c.category(ACT_DESC), c.tag("bieup_irregular"), c.batchimIs(["ㅂ"])],
                [o.dropDa(), o.dropBatchim("ㅂ"), o.append("워"), o.attach("ㅆ"), o.append("다고")], "춥다 -> 추웠다고"),
            rule("default", 100, [c.category(ACT_DESC)],
                [o.dropDa(), o.aeo(""), o.attach("ㅆ"), o.append("다고")], "가다 -> 갔다고"),
        ],
    }),

    definition({
        id: "quotedFutureMarker",
        label: "Future Statement Quotative Marker",
        korean: "(으)ㄹ 거라고",
        notes: "quotedFutureStatement without 하다, plus the irregular rules. 가다 -> 갈 거라고, 가지 않다 -> 가지 않을 거라고.",
        rules: [
            rule("hieut-irregular", 4, [c.category(ACT_DESC), c.tag("hieut_irregular"), c.batchimIs(["ㅎ"])],
                [o.dropDa(), o.dropBatchim("ㅎ"), o.attach("ㄹ"), o.append(" 거라고")], "그렇다 -> 그럴 거라고"),
            rule("bieup-irregular", 5, [c.category(ACT_DESC), c.tag("bieup_irregular"), c.batchimIs(["ㅂ"])],
                [o.dropDa(), o.dropBatchim("ㅂ"), o.append("울 거라고")], "춥다 -> 추울 거라고"),
            rule("digeut-irregular", 6, [c.category(ACT_DESC), c.tag("digeut_irregular"), c.batchimIs(["ㄷ"])],
                [o.dropDa(), o.swapBatchim("ㄷ", "ㄹ"), o.append("을 거라고")], "듣다 -> 들을 거라고"),
            rule("rieul-batchim", 10, [c.category(ACT_DESC), c.batchimIs(["ㄹ"])],
                [o.dropDa(), o.append(" 거라고")], "만들다 -> 만들 거라고"),
            rule("no-batchim", 20, [c.category(ACT_DESC), c.hasBatchim(false)],
                [o.dropDa(), o.attach("ㄹ"), o.append(" 거라고")], "가다 -> 갈 거라고"),
            rule("has-batchim", 30, [c.category(ACT_DESC), c.hasBatchim(true)],
                [o.dropDa(), o.append("을 거라고")], "먹다 -> 먹을 거라고"),
        ],
    }),

    definition({
        id: "quotedQuestionMarker",
        label: "Question Quotative Marker",
        korean: "냐고",
        notes: "quotedQuestionNyago without 하다, plus the ㄹ drop: 놀다 -> 노냐고. 피곤하다 -> 피곤하냐고, 피곤하지 않다 -> 피곤하지 않냐고.",
        rules: [
            rule("rieul-batchim", 10, [c.category(ACT_DESC), c.batchimIs(["ㄹ"])],
                [o.dropDa(), o.dropBatchim("ㄹ"), o.append("냐고")], "놀다 -> 노냐고. ㄹ drops before ㄴ."),
            rule("default", 100, [c.category(ACT_DESC)],
                [o.dropDa(), o.append("냐고")], "피곤하다 -> 피곤하냐고, 먹다 -> 먹냐고"),
        ],
    }),

    definition({
        id: "quotedFormalQuestionMarker",
        label: "Question Quotative Marker Formal",
        korean: "(으)냐고 / 느냐고",
        notes: "The fuller question quotative without 하다. Unlike quotedQuestionEunyago it branches: 있다/없다 take 느냐고 (맛있느냐고), vowel stems take 냐고, ㄹ drops, other batchim take 으냐고. 좋지 않다 -> 좋지 않으냐고.",
        rules: [
            rule("itda", 5, [c.category(ACT_DESC), c.endsWith(["있다", "없다"])],
                [o.dropDa(), o.append("느냐고")], "맛있다 -> 맛있느냐고"),
            rule("rieul-batchim", 10, [c.category(ACT_DESC), c.batchimIs(["ㄹ"])],
                [o.dropDa(), o.dropBatchim("ㄹ"), o.append("냐고")], "달다 -> 다냐고"),
            rule("no-batchim", 20, [c.category(ACT_DESC), c.hasBatchim(false)],
                [o.dropDa(), o.append("냐고")], "피곤하다 -> 피곤하냐고"),
            rule("has-batchim", 30, [c.category(ACT_DESC), c.hasBatchim(true)],
                [o.dropDa(), o.append("으냐고")], "좋다 -> 좋으냐고, 좋지 않다 -> 좋지 않으냐고"),
        ],
    }),

    definition({
        id: "quotedCommandMarker",
        label: "Command Quotative Marker",
        korean: "(으)라고",
        notes: "quotedCommand without 하다, with the no-batchim rule fixed: the original attaches ㄹ and gives 갈라고 for 가다. 먹지 말다 lands on the ㄹ rule: 먹지 말라고.",
        rules: [
            rule("rieul-batchim", 10, [c.category(["Action"]), c.batchimIs(["ㄹ"])],
                [o.dropDa(), o.append("라고")], "만들다 -> 만들라고, 먹지 말다 -> 먹지 말라고"),
            rule("no-batchim", 20, [c.category(["Action"]), c.hasBatchim(false)],
                [o.dropDa(), o.append("라고")], "가다 -> 가라고, 요리하다 -> 요리하라고"),
            rule("has-batchim", 30, [c.category(["Action"]), c.hasBatchim(true)],
                [o.dropDa(), o.append("으라고")], "먹다 -> 먹으라고"),
        ],
    }),

    definition({
        id: "quotedSuggestionMarker",
        label: "Suggestion Quotative Marker",
        korean: "자고",
        notes: "quotedSuggestion without 하다. 먹다 -> 먹자고, 먹지 말다 -> 먹지 말자고.",
        rules: [
            rule("default", 100, [c.category(["Action"])], [o.dropDa(), o.append("자고")], "먹다 -> 먹자고"),
        ],
    }),

    definition({
        id: "quotedRequestMarker",
        label: "Request Quotative Marker",
        korean: "아/어 달라고",
        notes: "quotedRequest without 하다, plus 돕다 -> 도와 달라고, which the original's 워 rule got wrong. 만들다 -> 만들어 달라고, 요리하다 -> 요리해 달라고, 만들지 말다 -> 만들지 말아 달라고.",
        rules: [
            rule("digeut-irregular", 10, [c.category(ACT_DESC), c.tag("digeut_irregular"), c.batchimIs(["ㄷ"])],
                [o.dropDa(), o.swapBatchim("ㄷ", "ㄹ"), o.aeo(" 달라고")], "듣다 -> 들어 달라고"),
            rule("bieup-wa", 15, [c.category(ACT_DESC), c.tag("bieup_irregular"), c.endsWith(["돕다", "곱다"])],
                [o.dropDa(), o.dropBatchim("ㅂ"), o.append("와 달라고")], "돕다 -> 도와 달라고. 돕다 and 곱다 are the only ㅂ stems that take 와."),
            rule("bieup-irregular", 20, [c.category(ACT_DESC), c.tag("bieup_irregular"), c.batchimIs(["ㅂ"])],
                [o.dropDa(), o.dropBatchim("ㅂ"), o.append("워 달라고")], "굽다 -> 구워 달라고"),
            rule("default", 100, [c.category(ACT_DESC)],
                [o.dropDa(), o.aeo(" 달라고")], "만들다 -> 만들어 달라고, 만들지 말다 -> 만들지 말아 달라고"),
        ],
    }),

    definition({
        id: "quotedIntentionMarker",
        label: "Intention / Will Quotative Marker",
        korean: "겠다고",
        notes: "quotedIntentionWill without 하다. 운동하다 -> 운동하겠다고, 운동하지 않다 -> 운동하지 않겠다고. 겠 starts with a consonant, so no irregular rules are needed.",
        rules: [
            rule("default", 100, [c.category(ACT_DESC)], [o.dropDa(), o.append("겠다고")], "운동하다 -> 운동하겠다고"),
        ],
    }),

    definition({
        id: "quotedNounNegativeMarker",
        label: "Negative Noun Quotative Marker",
        korean: "이/가 아니라고",
        notes: "The negative of quotedNounStatement: 의사 -> 의사가 아니라고, 학생 -> 학생이 아니라고. 아니다 takes 이/가, baked in here the way the copulaNegative set bakes it in.",
        rules: [
            rule("has-batchim", 10, [c.category(NOUNS), c.hasBatchim(true)], [o.append("이 아니라고")], "학생 -> 학생이 아니라고"),
            rule("no-batchim", 20, [c.category(NOUNS), c.hasBatchim(false)], [o.append("가 아니라고")], "의사 -> 의사가 아니라고"),
        ],
    }),
];

/* ------------------------------------------------ write */

writeFileSync("reported-patterns.json", `${JSON.stringify({
    learnkrEngineTransfer: 1,
    exportedAt: new Date().toISOString(),
    sections: ["patterns", "alterationDefinitions"],
    patterns,
    alterationDefinitions,
}, null, 2)}\n`);

console.log(`Wrote reported-patterns.json: ${patterns.length} patterns, ${alterationDefinitions.length} alteration definitions.`);
