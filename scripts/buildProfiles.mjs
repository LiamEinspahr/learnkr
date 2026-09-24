/* Builds generation-profiles.json and pattern-retag.json.

The 16 profiles this replaces overlapped in ways nothing in the data justified: five of them
existed only to pin the `construction` axis, two rolled a speech level the patterns they admitted
could not produce, and nine of them admitted every pattern in the config including the 28 whose
ending is a fixed 요 form.

Two findings from `npm run engine:audit:register` drive the whole design.

1. Twenty-eight of the 110 patterns have their register BAKED IN. 거든요, 잖아요, 주세요, 는 게
   좋겠어요 and 죠 are 해요체 whatever the roll says, and 군, 네 and (으)ㄹ래 are 해체 whatever the roll
   says. A profile that rolls casual and then selects 거든요 produces 나는 피곤하거든요, which is two
   registers in one sentence. No existing tag separates the two groups - `spoken_ending` contains
   both, and `tagQuestion` carries neither - so this file adds `polite_only` and `casual_only`,
   alongside the `past_only` that already exists, and emits the 28 affected patterns as
   replacements.

2. The `construction` axis never needs pinning. A definition claiming a group still applies when
   the roll leaves that group unconstrained, and only one pattern in the config lists two
   definitions in the construction bucket. So the five drill* profiles were pinning an axis that
   does nothing, and the grammar-point profiles here narrow by pattern tag instead.

Usage:
  node scripts/buildProfiles.mjs
*/

import { readFileSync, writeFileSync } from "node:fs";

const live = JSON.parse(readFileSync("engine-config-live-2026-09-22.json", "utf8"));
const coverage = JSON.parse(readFileSync("coverage-patterns.json", "utf8"));
const fixed = JSON.parse(readFileSync("fixed-patterns.json", "utf8"));

const ALL_TENSES = ["present", "past", "future"];
const ALL_LEVELS = ["casual", "polite", "formal"];

/* ---------------------------------------------------------------- the retag */

/* Straight from the audit output. Grouped by what the group has in common rather than by which
file the pattern came from, because that is what a reader needs to check the list against. */
const POLITE_ONLY = [
    /* 해요체 sentence-enders with the 요 built in. */
    "tagQuestion",              // 재미있죠
    "contextTrailFeeling",      // 피곤한데요
    "contextTrailJob",          // 의사인데요
    "noticedOpinion",           // 재미있더라고요
    "inferredActivity",         // 운동하나 봐요
    "realizationWeather",       // 맑군요
    "mildPushbackTaste",        // 맛있는걸요
    "insistedFeeling",          // 피곤하다니까요
    "supposedWeather",          // 흐릴 텐데요
    "reactionOpinion",          // 재미있네요
    "decidedToDo",              // 했거든요
    "hadBetterDoNow",           // 는 게 좋겠어요
    "guessFromEvidence",        // 보네요
    "mustBeTasty",              // 맛있겠네요
    "confirmedTaste",           // 맛있지요
    "sharedKnowledgeOpinion",   // 재미있잖아요
    "explainedFeeling",         // 피곤하거든요
    "reassertedFeeling",        // 피곤하다고요
    "reassertedJob",            // 의사라고요
    "reassertedQuestion",       // 맛있냐고요
    /* Requests and offers, which only exist in 해요체 in this config. */
    "shallWeEat",               // 먹을까요
    "politeFavourRequest",      // 만들어 주세요
    "politeProhibition",        // 먹지 말아 주세요
    "askPermission",            // 가도 돼요
    "offerToHelp",              // 만들어 줄게요
];

const CASUAL_ONLY = [
    "personalPreferenceWill",   // 먹을래
    "realizedOpinion",          // 재미있군
    "reactedFeeling",           // 피곤하네
];

const NEW_TAGS = ["polite_only", "casual_only"];

/* fixed-patterns.json already replaces ten of the live patterns, so a retag has to start from
that version or it would silently undo those fixes. */
const fixedById = new Map(fixed.patterns.map((pattern) => [pattern.id, pattern]));
const patternsById = new Map();

for (const pattern of live.patterns) {
    patternsById.set(pattern.id, fixedById.get(pattern.id) ?? pattern);
}

for (const pattern of coverage.patterns) {
    patternsById.set(pattern.id, pattern);
}

const RETAG_NOTE = "its ending is fixed and ignores the speech-level roll.";

/* This script rewrites coverage-patterns.json in place, so it has to be safe to run twice:
whatever a previous run added is stripped before this one adds it again. */
function withoutRetagTraces(pattern) {
    const notes = pattern.notes
        .replace(/\s*Tagged (polite_only|casual_only): [^.]*\./g, "")
        .trim();

    return {
        ...pattern,
        tags: pattern.tags.filter((tag) => !NEW_TAGS.includes(tag)),
        notes,
    };
}

const retagged = [];

for (const [ids, tag] of [[POLITE_ONLY, "polite_only"], [CASUAL_ONLY, "casual_only"]]) {
    for (const id of ids) {
        const stored = patternsById.get(id);

        if (stored === undefined) {
            throw new Error(`retag names ${id}, which is in neither the live config nor the new patterns`);
        }

        const pattern = withoutRetagTraces(stored);

        retagged.push({
            ...pattern,
            tags: [...pattern.tags, tag],
            notes: pattern.notes === ""
                ? `Tagged ${tag}: ${RETAG_NOTE}`
                : `${pattern.notes} Tagged ${tag}: ${RETAG_NOTE}`,
        });
    }
}

/* The same tag has to go into coverage-patterns.json, or reimporting that file from scratch
would put the old tags back. */
const retaggedById = new Map(retagged.map((pattern) => [pattern.id, pattern]));

coverage.patterns = coverage.patterns.map((pattern) => retaggedById.get(pattern.id) ?? pattern);

coverage.configLists.tags = [...new Set([...coverage.configLists.tags, ...NEW_TAGS])];

/* nearMissPast is folded into pastRecall, so the profile it shipped with goes away. */
delete coverage.generationProfiles;
coverage.sections = ["patterns", "configLists.tags"];

writeFileSync("coverage-patterns.json", `${JSON.stringify(coverage, null, 2)}\n`);

writeFileSync("pattern-retag.json", `${JSON.stringify({
    learnkrEngineTransfer: 1,
    sections: ["patterns", "configLists.tags"],
    patterns: retagged,
    configLists: { tags: NEW_TAGS },
}, null, 2)}\n`);

/* ---------------------------------------------------------------- the profiles */

const profiles = [];

/* The three mechanical blocks, derived rather than typed out per profile. Getting one of them
wrong is invisible in review and obvious in the output: guessAndOpinion prefers the topic tag,
which pulled in 재미있군, and the first draft of this file forgot to block it.

  polite_only   safe only where polite is the ONLY level rolled
  casual_only   safe only where casual is the ONLY level rolled
  past_only     safe only where past is the ONLY tense rolled

A profile that prefers one of these tags is exempt for that tag, since preferring it is a
statement that the profile exists for those patterns. */
function mechanicalBlocks(speechLevel, tense, prefer) {
    const blocks = [];
    const onlyLevel = speechLevel.length === 1 ? speechLevel[0] : null;
    const onlyTense = tense.length === 1 ? tense[0] : null;

    if (onlyLevel !== "polite" && !prefer.includes("polite_only")) blocks.push("polite_only");
    if (onlyLevel !== "casual" && !prefer.includes("casual_only")) blocks.push("casual_only");
    if (onlyTense !== "past" && !prefer.includes("past_only")) blocks.push("past_only");

    return blocks;
}

function profile(spec) {
    const speechLevel = spec.speechLevel;
    const tense = spec.tense ?? ALL_TENSES;
    const prefer = spec.prefer ?? [];

    profiles.push({
        id: spec.id,
        kind: spec.kind,
        variants: {
            speechLevel,
            tense,
        },
        blockedFormalities: [],
        preferredNaturalnessTags: [],
        blockedNaturalnessTags: spec.blockedNaturalnessTags ?? [],
        preferredTags: [],
        blockedTags: [],
        preferredCategories: [],
        blockedCategories: [],
        preferredPatternTags: prefer,
        blockedPatternTags: [
            ...mechanicalBlocks(speechLevel, tense, prefer),
            ...(spec.block ?? []),
        ],
        preferredConstructionTypes: spec.preferTypes ?? [],
        blockedConstructionTypes: [],
        weightBoost: 1,
        isEnabled: true,
        notes: spec.notes,
    });
}

/* ===== the four register profiles: broad by design, so they name no preferred tags ===== */

profile({
    id: "casual",
    kind: "register",
    speechLevel: ["casual"],

    notes: "해체 across every pattern that can produce it. Blocks polite_only, the 25 patterns whose ending carries a built-in 요 - without that block a casual roll selects 나 as the subject and then closes the sentence with 거든요, which is two registers in one sentence. The three casual_only patterns are admitted here and nowhere else useful, which is the point.",
});

profile({
    id: "polite",
    kind: "register",
    speechLevel: ["polite"],

    notes: "해요체, and the widest profile in the set: every pattern except the three whose ending is a fixed 해체 form. Use this one when you want the whole corpus.",
});

profile({
    id: "formal",
    kind: "register",
    speechLevel: ["formal"],

    notes: "합쇼체 across the register-flexible patterns. Both fixed groups are blocked: 거든요 and 군 are no more 합쇼체 than each other, and this config has no 합쇼체 form of either. past_only is blocked in all four register profiles because nearlyDidIt renders 뻔하다 on anything but a past roll; pastRecall is where it belongs.",
});

profile({
    id: "mixedRegister",
    kind: "register",
    speechLevel: ALL_LEVELS,

    notes: "The register drill: one sentence casual, the next formal, same pattern pool. Limited to the register-flexible patterns on purpose - a pattern with a fixed ending would sit in this profile ignoring every roll and quietly make the drill useless.",
});

/* ===== grammar points: specific, so each names the tags it is about ===== */

profile({
    id: "honorific",
    kind: "custom",
    speechLevel: ["polite", "formal"],
    prefer: ["honorific"],
    blockedNaturalnessTags: ["awkward_combo", "needs_context", "stilted", "textbook_only"],
    notes: "존댓말 with an honorific subject: 계시다, 드시다, 주무시다 and the (으)시 endings. Casual is left out because an honorific subject with a 해체 ending is the one register clash this config can still produce - 할머니는 가셔 is not a sentence anyone says. The construction:plain pin the old honorificPractice carried is dropped: neither honorific pattern lists a definition in the construction bucket, so it never did anything.",
});

profile({
    id: "twoClauses",
    kind: "semantic",
    speechLevel: ALL_LEVELS,
    prefer: ["twoclause"],
    notes: "The 16 connector patterns: 면, 아/어도, 기 때문에, 기 전에, ㄹ 때, 고 나서, 자마자, 다가, 면서, 는 동안, ㄴ 지, 다 보니까, 려면, 지만, 고, 아/어서. All three registers are safe because the connector never takes the ending - clause two does.",
});

profile({
    id: "quotativeForms",
    kind: "semantic",
    speechLevel: ALL_LEVELS,
    prefer: ["quotative"],
    notes: "Reported speech: 다고 하다 and its ten siblings for statements, questions, commands, suggestions, requests and intentions. Every one of them ends in 하다, so the rolled ending lands on the reporting verb and all three registers work. The three reassertion patterns (다고요, 라고요, 냐고요) are NOT here - their 요 is fixed, so they live in spokenEndings.",
});

profile({
    id: "spokenEndings",
    kind: "custom",
    speechLevel: ["polite"],
    tense: ["future"],
    prefer: ["spoken_ending"],

    notes: "The 해요체 conversational enders: 네요, 군요, 거든요, 잖아요, 지요, 는걸요, 더라고요, 다니까요, 한데요, ㄹ 텐데요, 나 봐요, ㄹ까요, 다고요. speechLevel is pinned to polite because every one of them carries 요. tense is pinned to future for one pattern only: promisedAction routes through the speechLevel+tense bucket, and future is the roll that reaches 을게요 rather than a plain present. On the rest both axes are inert.",
});

profile({
    id: "casualEndings",
    kind: "custom",
    speechLevel: ["casual"],
    prefer: ["casual_only"],
    notes: "The 해체 twins of the spoken enders: 군, 네 and (으)ㄹ래. Three patterns, and they need their own profile because their 요-less ending is as fixed as 거든요's 요 is - anything but a casual roll mixes registers.",
});

profile({
    id: "negation",
    kind: "semantic",
    speechLevel: ALL_LEVELS,
    prefer: ["negation"],

    notes: "The five ways this config says no: 지 않다, 지 못하다, 안, 못, and 면 안 되다, plus 아니다 for nouns. politeProhibition is blocked because 먹지 말아 주세요 is a fixed 해요체 request rather than a negation that conjugates - it drills in requestsAndOffers.",
});

profile({
    id: "requestsAndOffers",
    kind: "semantic",
    speechLevel: ["polite"],
    prefer: ["request", "permission"],
    preferTypes: ["Request"],
    notes: "Asking for things: 주세요, 지 말아 주세요, 아/어도 돼요, 아/어 줄게요, ㄹ까요, 아/어 보다, and the 혹시 … 있어요? opener. Polite only, because every request form in this config is 해요체. Selected by construction type as well as by tag, so the untagged softenedRequest is included.",
});

profile({
    id: "movementAndPlaces",
    kind: "semantic",
    speechLevel: ALL_LEVELS,
    preferTypes: ["Location"],
    block: ["honorific"],
    notes: "Going and arriving: 에 가다, 으로 가다, 러 가다, ㄴ 적이 있다, 면 안 되다, 갔다고 하다. Selected by construction type, which is what makes it work at all - seven of the nine Location patterns carry no tags. The two honorific movement patterns are blocked because this profile rolls casual and 할머니는 가셔 clashes; they drill in the honorific profile.",
});

profile({
    id: "wantsPlansAndAbility",
    kind: "semantic",
    speechLevel: ALL_LEVELS,
    prefer: ["construction_want", "construction_plan", "construction_attempt", "construction_ability"],
    preferTypes: ["Preference"],

    notes: "What someone wants, intends and can do: 고 싶다, 고 싶어 하다, 려고 하다, 기로 했다, 아/어 보다, ㄹ 수 있다, ㄹ 수 없다, ㄹ 수도 있다, ㄹ 줄 알다, and the three preference patterns. The old drillWant and drillAbility pinned construction:want and construction:ability to do this; the pin was never necessary, because a construction definition applies whenever the roll leaves that axis alone.",
});

profile({
    id: "guessAndOpinion",
    kind: "semantic",
    speechLevel: ALL_LEVELS,
    prefer: ["construction_guess", "topic"],

    notes: "Hedged judgements: 는 것 같다, ㄹ 것 같다, 다고 생각하다, 아/어 보이다, and the topic-comment frame they sit in. Replaces drillGuess, which pinned construction:[guess, opinion] - a coin flip between hedgedOpinion's two constructions that made its English a coin flip too.",
});

profile({
    id: "changeAndProgress",
    kind: "semantic",
    speechLevel: ALL_LEVELS,
    prefer: ["construction_change", "construction_progressive", "construction_obligation"],
    notes: "States turning into other states and actions under way: 아/어지다, 게 되다, 고 있다, 아/어 버리다, 기 시작하다, 아/어야 하다, 아/어야 되다. Replaces drillProgressive and drillObligation, both of which pinned an axis that did nothing.",
});

profile({
    id: "foodTalk",
    kind: "semantic",
    speechLevel: ALL_LEVELS,
    prefer: ["food"],

    notes: "Eating and tasting, register-flexible only. The five fixed-요 food patterns (먹을까요, 맛있는걸요, 맛있겠네요, 맛있지요, 맛있냐고요) are blocked here and drilled in spokenEndings instead.",
});

profile({
    id: "pastRecall",
    kind: "custom",
    speechLevel: ALL_LEVELS,
    tense: ["past"],

    notes: "The only profile that pins tense. Past is where every irregular actually bites - 어려웠어요, 들었어요, 그랬어요, 추웠습니다 - and nothing else drills it in isolation. Both fixed-ending groups are blocked because their ending ignores the tense roll, which would fill a past drill with present-tense sentences. nearMissPast is folded in here: 뻔했어요 needs exactly this roll and nothing else about it was special.",
});

writeFileSync("generation-profiles.json", `${JSON.stringify({
    learnkrEngineTransfer: 1,
    sections: ["generationProfiles"],
    generationProfiles: profiles,
}, null, 2)}\n`);

console.log(`Wrote generation-profiles.json: ${profiles.length} profiles.`);
console.log(`Wrote pattern-retag.json: ${retagged.length} patterns, ${NEW_TAGS.length} new tags.`);
console.log(`Updated coverage-patterns.json in place with the new tags.`);
