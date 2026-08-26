import type { EngineAlterationDefinition } from "../structure/engine-alteration-definition/EngineAlterationDefinition";
import { EngineMorpheme } from "../structure/engine-morpheme/EngineMorpheme";

const predicateCategories = ["Action", "DescriptiveState"];
const nounLikeCategories = ["Drink", "Food", "Object", "Person", "LocationDirection", "Quantity", "Counter"];

function aeoDefinition(
    id: string,
    label: string,
    korean: string,
    suffix: string,
    notes: string,
    kind: EngineAlterationDefinition["kind"] = "conjugation",
    register?: EngineAlterationDefinition["register"]
): EngineAlterationDefinition {
    return {
        id,
        label,
        korean,
        kind,
        canChangeHostWord: true,
        register,
        notes,
        rules: [
            {
                id: "digeut-irregular",
                priority: 10,
                conditions: [
                    { target: "currentSlot", type: "categoryIs", values: predicateCategories },
                    { target: "currentSlot", type: "hasTag", value: "digeut_irregular" },
                    { target: "currentSlot", type: "finalBatchimIs", values: ["ㄷ"] },
                ],
                operations: [
                    { target: "currentSlot", type: "removeEnding", value: "다" },
                    { target: "currentSlot", type: "replaceFinalBatchim", from: "ㄷ", to: "ㄹ" },
                    { target: "currentSlot", type: "applyAEO", suffix },
                ],
                notes: "ㄷ irregular before 아/어.",
            },
            {
                id: "bieup-irregular",
                priority: 20,
                conditions: [
                    { target: "currentSlot", type: "categoryIs", values: predicateCategories },
                    { target: "currentSlot", type: "hasTag", value: "bieup_irregular" },
                    { target: "currentSlot", type: "finalBatchimIs", values: ["ㅂ"] },
                ],
                operations: [
                    { target: "currentSlot", type: "removeEnding", value: "다" },
                    { target: "currentSlot", type: "removeFinalBatchim", value: "ㅂ" },
                    { target: "currentSlot", type: "append", value: `워${suffix}` },
                ],
                notes: "ㅂ irregular before 아/어.",
            },
            {
                id: "default",
                priority: 100,
                conditions: [
                    { target: "currentSlot", type: "categoryIs", values: predicateCategories },
                ],
                operations: [
                    { target: "currentSlot", type: "removeEnding", value: "다" },
                    { target: "currentSlot", type: "applyAEO", suffix },
                ],
                notes: "Default 아/어 contraction.",
            },
        ],
    };
}

function eulDefinition(
    id: string,
    label: string,
    korean: string,
    suffix: string,
    notes: string,
    kind: EngineAlterationDefinition["kind"] = "conjugation"
): EngineAlterationDefinition {
    return {
        id,
        label,
        korean,
        kind,
        canChangeHostWord: true,
        notes,
        rules: [
            {
                id: "rieul-batchim",
                priority: 10,
                conditions: [
                    { target: "currentSlot", type: "categoryIs", values: predicateCategories },
                    { target: "currentSlot", type: "finalBatchimIs", values: ["ㄹ"] },
                ],
                operations: [
                    { target: "currentSlot", type: "removeEnding", value: "다" },
                    { target: "currentSlot", type: "append", value: suffix },
                ],
                notes: "ㄹ batchim uses the bare suffix.",
            },
            {
                id: "no-batchim",
                priority: 20,
                conditions: [
                    { target: "currentSlot", type: "categoryIs", values: predicateCategories },
                    { target: "currentSlot", type: "hasBatchim", value: false },
                ],
                operations: [
                    { target: "currentSlot", type: "removeEnding", value: "다" },
                    { target: "currentSlot", type: "attachFinalConsonant", value: "ㄹ" },
                    { target: "currentSlot", type: "append", value: suffix },
                ],
                notes: "No batchim takes ㄹ.",
            },
            {
                id: "has-batchim-not-rieul",
                priority: 30,
                conditions: [
                    { target: "currentSlot", type: "categoryIs", values: predicateCategories },
                    { target: "currentSlot", type: "hasBatchim", value: true },
                    { target: "currentSlot", type: "finalBatchimIsNot", values: ["ㄹ"] },
                ],
                operations: [
                    { target: "currentSlot", type: "removeEnding", value: "다" },
                    { target: "currentSlot", type: "append", value: `을${suffix}` },
                ],
                notes: "Batchim takes 을.",
            },
        ],
    };
}

/* The 합니다 speech level, which had no definition anywhere before. Three cases, and the ㄹ one
has to come first: 살다 loses its ㄹ before taking ㅂ니다, so testing for batchim generally would
send it down the 습니다 branch and produce 살습니다. */
function formalPresentDefinition(): EngineAlterationDefinition {
    return {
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
                    { target: "currentSlot", type: "categoryIs", values: predicateCategories },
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
                    { target: "currentSlot", type: "categoryIs", values: predicateCategories },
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
                    { target: "currentSlot", type: "categoryIs", values: predicateCategories },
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
}

function euryeoDefinition(
    id: string,
    label: string,
    korean: string,
    notes: string
): EngineAlterationDefinition {
    return {
        id,
        label,
        korean,
        kind: "conjugation",
        canChangeHostWord: true,
        notes,
        rules: [
            {
                id: "rieul-or-no-batchim",
                priority: 10,
                conditions: [
                    { target: "currentSlot", type: "categoryIs", values: predicateCategories },
                    { target: "currentSlot", type: "finalBatchimIsNot", values: ["ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"] },
                ],
                operations: [
                    { target: "currentSlot", type: "removeEnding", value: "다" },
                    { target: "currentSlot", type: "append", value: "려고 하다" },
                ],
                notes: "No batchim or ㄹ batchim takes 려고 하다.",
            },
            {
                id: "has-batchim-not-rieul",
                priority: 20,
                conditions: [
                    { target: "currentSlot", type: "categoryIs", values: predicateCategories },
                    { target: "currentSlot", type: "hasBatchim", value: true },
                    { target: "currentSlot", type: "finalBatchimIsNot", values: ["ㄹ"] },
                ],
                operations: [
                    { target: "currentSlot", type: "removeEnding", value: "다" },
                    { target: "currentSlot", type: "append", value: "으려고 하다" },
                ],
                notes: "Batchim other than ㄹ takes 으려고 하다.",
            },
        ],
    };
}

function simpleAppendDefinition(
    id: string,
    label: string,
    korean: string,
    suffix: string,
    notes: string,
    kind: EngineAlterationDefinition["kind"] = "conjugation",
    categories: string[] = predicateCategories
): EngineAlterationDefinition {
    return {
        id,
        label,
        korean,
        kind,
        canChangeHostWord: true,
        notes,
        rules: [
            {
                id: "default",
                priority: 100,
                conditions: [
                    { target: "currentSlot", type: "categoryIs", values: categories },
                ],
                operations: [
                    { target: "currentSlot", type: "removeEnding", value: "다" },
                    { target: "currentSlot", type: "append", value: suffix },
                ],
                notes,
            },
        ],
    };
}

function linkedParticleDefinition(
    id: string,
    label: string,
    korean: string,
    batchimValue: string,
    noBatchimValue: string,
    notes: string
): EngineAlterationDefinition {
    return {
        id,
        label,
        korean,
        kind: "particle",
        canChangeHostWord: false,
        notes,
        rules: [
            {
                id: "has-batchim",
                priority: 10,
                conditions: [
                    { target: "linkedSlot", type: "hasBatchim", value: true },
                ],
                operations: [
                    { target: "currentSlot", type: "set", value: batchimValue },
                ],
                notes: `Batchim host takes ${batchimValue}.`,
            },
            {
                id: "no-batchim",
                priority: 20,
                conditions: [
                    { target: "linkedSlot", type: "hasBatchim", value: false },
                ],
                operations: [
                    { target: "currentSlot", type: "set", value: noBatchimValue },
                ],
                notes: `No-batchim host takes ${noBatchimValue}.`,
            },
        ],
    };
}

export const engineDefaultImportPayload: {
    morphemes: EngineMorpheme[];
    alterationDefinitions: EngineAlterationDefinition[];
    configLists: Record<string, string[]>;
} = {
    morphemes: [
        new EngineMorpheme({ id: "degree_maeu", korean: "매우", english: "very", category: "DegreeAdverb", tags: ["degree_adverb", "high_degree", "formal"], isEnabled: true, notes: "Common degree adverb." }),
        new EngineMorpheme({ id: "degree_aju", korean: "아주", english: "very", category: "DegreeAdverb", tags: ["degree_adverb", "high_degree"], isEnabled: true, notes: "Common degree adverb." }),
        new EngineMorpheme({ id: "degree_neomu", korean: "너무", english: "too / very", category: "DegreeAdverb", tags: ["degree_adverb", "high_degree", "conversation"], isEnabled: true, notes: "Common degree adverb." }),
        new EngineMorpheme({ id: "degree_jogeum", korean: "조금", english: "a little", category: "DegreeAdverb", tags: ["degree_adverb", "low_degree", "softener"], isEnabled: true, notes: "Common degree adverb." }),
        new EngineMorpheme({ id: "degree_yakgan", korean: "약간", english: "slightly", category: "DegreeAdverb", tags: ["degree_adverb", "low_degree"], isEnabled: true, notes: "Common degree adverb." }),
        new EngineMorpheme({ id: "degree_sangdanghi", korean: "상당히", english: "quite / considerably", category: "DegreeAdverb", tags: ["degree_adverb", "medium_high_degree"], isEnabled: true, notes: "Common degree adverb." }),
        new EngineMorpheme({ id: "degree_kkwae", korean: "꽤", english: "quite", category: "DegreeAdverb", tags: ["degree_adverb", "medium_high_degree"], isEnabled: true, notes: "Common degree adverb." }),
        new EngineMorpheme({ id: "degree_doege", korean: "되게", english: "very", category: "DegreeAdverb", tags: ["degree_adverb", "high_degree", "casual", "conversation"], formalities: ["casual"], isEnabled: true, notes: "Common spoken degree adverb." }),
        new EngineMorpheme({ id: "degree_jeongmal", korean: "정말", english: "really", category: "DegreeAdverb", tags: ["degree_adverb", "emphasis", "conversation"], isEnabled: true, notes: "Common degree adverb." }),
        new EngineMorpheme({ id: "degree_jinjja", korean: "진짜", english: "really", category: "DegreeAdverb", tags: ["degree_adverb", "emphasis", "casual", "conversation"], formalities: ["casual"], isEnabled: true, notes: "Common spoken degree adverb." }),
        new EngineMorpheme({ id: "degree_mucheok", korean: "무척", english: "very", category: "DegreeAdverb", tags: ["degree_adverb", "high_degree"], isEnabled: true, notes: "Common degree adverb." }),
        new EngineMorpheme({ id: "degree_jinjaro", korean: "진짜로", english: "really", category: "DegreeAdverb", tags: ["degree_adverb", "emphasis", "casual", "conversation"], formalities: ["casual"], isEnabled: true, notes: "Common spoken degree adverb." }),
        new EngineMorpheme({ id: "degree_eomcheong", korean: "엄청", english: "extremely", category: "DegreeAdverb", tags: ["degree_adverb", "high_degree", "casual", "conversation"], formalities: ["casual"], isEnabled: true, notes: "Common spoken degree adverb." }),
        new EngineMorpheme({ id: "degree_goengjanghi", korean: "굉장히", english: "extremely", category: "DegreeAdverb", tags: ["degree_adverb", "high_degree"], isEnabled: true, notes: "Common degree adverb." }),
        new EngineMorpheme({ id: "degree_wanjeon", korean: "완전", english: "totally", category: "DegreeAdverb", tags: ["degree_adverb", "high_degree", "casual", "conversation"], formalities: ["casual"], isEnabled: true, notes: "Common spoken degree adverb." }),
        new EngineMorpheme({ id: "degree_jom", korean: "좀", english: "a bit", category: "DegreeAdverb", tags: ["degree_adverb", "low_degree", "softener", "conversation"], formalities: ["casual"], isEnabled: true, notes: "Very common spoken softener." }),
        /* The one place where swapping the morpheme *is* the register change, which is why the
        category is kept this tight. Indefinites like 어디나 belong to the category matching the
        position they fill, carrying an indefinite tag; putting them here would fill a subject
        slot with words the register cannot tell apart. */
        /* The topic_particle tag is what lets a linked particle slot agree with these hosts.
        Link agreement intersects the two tag lists, so a host has to carry the tag of the
        particle it takes — the same arrangement that makes 커피 and 잔 agree through
        drink_counter. Without it the particle slot finds no agreeing candidate and drops. */
        new EngineMorpheme({ id: "pronoun_jeo", korean: "저", english: "I", category: "Pronoun", tags: ["pronoun", "first_person", "singular", "topic_particle"], formalities: ["polite", "formal"], isEnabled: true, notes: "Humble first person, for polite and formal speech." }),
        new EngineMorpheme({ id: "pronoun_na", korean: "나", english: "I", category: "Pronoun", tags: ["pronoun", "first_person", "singular", "topic_particle"], formalities: ["casual"], isEnabled: true, notes: "Plain first person, for casual speech." }),
        new EngineMorpheme({ id: "pronoun_jeohui", korean: "저희", english: "we", category: "Pronoun", tags: ["pronoun", "first_person", "plural", "topic_particle"], formalities: ["polite", "formal"], isEnabled: true, notes: "Humble first person plural." }),
        new EngineMorpheme({ id: "pronoun_uri", korean: "우리", english: "we", category: "Pronoun", tags: ["pronoun", "first_person", "plural", "topic_particle"], formalities: ["casual"], isEnabled: true, notes: "Plain first person plural." }),
        new EngineMorpheme({ id: "particle_topic", korean: "은", english: "topic marker", category: "Particle", tags: ["topic_particle", "particle"], isEnabled: true, notes: "Placeholder particle resolved by topicParticle." }),
        new EngineMorpheme({ id: "particle_subject", korean: "이", english: "subject marker", category: "Particle", tags: ["subject_particle", "particle"], isEnabled: true, notes: "Placeholder particle resolved by subjectParticle." }),
        new EngineMorpheme({ id: "particle_location", korean: "에", english: "at / to", category: "Particle", tags: ["location_particle", "particle"], isEnabled: true, notes: "Location particle." }),
        new EngineMorpheme({ id: "particle_instrumental_direction", korean: "으로", english: "by / toward", category: "Particle", tags: ["instrumental_direction_particle", "particle"], isEnabled: true, notes: "Placeholder particle resolved by instrumentalDirectionParticle." }),
    ],
    alterationDefinitions: [
        linkedParticleDefinition("topicParticle", "Topic Particle", "은/는", "은", "는", "Selects 은 or 는 from linked host batchim."),
        linkedParticleDefinition("subjectParticle", "Subject Particle", "이/가", "이", "가", "Selects 이 or 가 from linked host batchim."),
        linkedParticleDefinition("objectParticle", "Object Particle", "을/를", "을", "를", "Selects 을 or 를 from linked host batchim."),
        {
            id: "instrumentalDirectionParticle",
            label: "Instrumental / Direction Particle",
            korean: "으로/로",
            kind: "particle",
            canChangeHostWord: false,
            notes: "Selects 으로 or 로 from linked host batchim, with ㄹ taking 로.",
            rules: [
                {
                    id: "rieul-batchim",
                    priority: 10,
                    conditions: [{ target: "linkedSlot", type: "finalBatchimIs", values: ["ㄹ"] }],
                    operations: [{ target: "currentSlot", type: "set", value: "로" }],
                    notes: "ㄹ batchim takes 로.",
                },
                {
                    id: "has-batchim-not-rieul",
                    priority: 20,
                    conditions: [
                        { target: "linkedSlot", type: "hasBatchim", value: true },
                        { target: "linkedSlot", type: "finalBatchimIsNot", values: ["ㄹ"] },
                    ],
                    operations: [{ target: "currentSlot", type: "set", value: "으로" }],
                    notes: "Batchim other than ㄹ takes 으로.",
                },
                {
                    id: "no-batchim",
                    priority: 30,
                    conditions: [{ target: "linkedSlot", type: "hasBatchim", value: false }],
                    operations: [{ target: "currentSlot", type: "set", value: "로" }],
                    notes: "No batchim takes 로.",
                },
            ],
        },
        {
            id: "locationParticle",
            label: "Location Particle",
            korean: "에",
            kind: "particle",
            canChangeHostWord: false,
            notes: "Static location particle.",
            rules: [
                {
                    id: "default",
                    priority: 100,
                    conditions: [],
                    operations: [{ target: "currentSlot", type: "set", value: "에" }],
                    notes: "Always 에.",
                },
            ],
        },
        /* The three speech levels a sentence can end on, each tagged with the register it
        produces so a slot can ask for "whichever one this generation rolled". */
        aeoDefinition("presentSimpleAEO", "Present Simple", "아/어", "", "Creates the informal 아/어 surface form.", "conjugation", "casual"),
        aeoDefinition("politePresent", "Polite Present", "아/어요", "요", "Creates the polite 아/어요 surface form.", "conjugation", "polite"),
        formalPresentDefinition(),
        {
            id: "politePast",
            label: "Polite Past",
            korean: "았/었어요",
            kind: "conjugation",
            canChangeHostWord: true,
            notes: "Creates the polite past 았/었어요 surface form.",
            rules: [
                {
                    id: "digeut-irregular",
                    priority: 10,
                    conditions: [
                        { target: "currentSlot", type: "categoryIs", values: predicateCategories },
                        { target: "currentSlot", type: "hasTag", value: "digeut_irregular" },
                        { target: "currentSlot", type: "finalBatchimIs", values: ["ㄷ"] },
                    ],
                    operations: [
                        { target: "currentSlot", type: "removeEnding", value: "다" },
                        { target: "currentSlot", type: "replaceFinalBatchim", from: "ㄷ", to: "ㄹ" },
                        { target: "currentSlot", type: "applyAEO", suffix: "" },
                        { target: "currentSlot", type: "attachFinalConsonant", value: "ㅆ" },
                        { target: "currentSlot", type: "append", value: "어요" },
                    ],
                    notes: "듣다 -> 들었어요.",
                },
                {
                    id: "bieup-irregular",
                    priority: 20,
                    conditions: [
                        { target: "currentSlot", type: "categoryIs", values: predicateCategories },
                        { target: "currentSlot", type: "hasTag", value: "bieup_irregular" },
                        { target: "currentSlot", type: "finalBatchimIs", values: ["ㅂ"] },
                    ],
                    operations: [
                        { target: "currentSlot", type: "removeEnding", value: "다" },
                        { target: "currentSlot", type: "removeFinalBatchim", value: "ㅂ" },
                        { target: "currentSlot", type: "append", value: "워" },
                        { target: "currentSlot", type: "attachFinalConsonant", value: "ㅆ" },
                        { target: "currentSlot", type: "append", value: "어요" },
                    ],
                    notes: "춥다 -> 추웠어요.",
                },
                {
                    id: "default",
                    priority: 100,
                    conditions: [{ target: "currentSlot", type: "categoryIs", values: predicateCategories }],
                    operations: [
                        { target: "currentSlot", type: "removeEnding", value: "다" },
                        { target: "currentSlot", type: "applyAEO", suffix: "" },
                        { target: "currentSlot", type: "attachFinalConsonant", value: "ㅆ" },
                        { target: "currentSlot", type: "append", value: "어요" },
                    ],
                    notes: "Default 았/었어요.",
                },
            ],
        },
        simpleAppendDefinition("presentProgressiveBase", "Present Progressive Base", "고 있다", "고 있다", "Creates 고 있다 for progressive actions."),
        simpleAppendDefinition("wantToBase", "Want To Base", "고 싶다", "고 싶다", "Creates 고 싶다. Chain with politePresent or politePast."),
        simpleAppendDefinition("thirdPersonWantBase", "Third Person Want Base", "고 싶어 하다", "고 싶어 하다", "Creates 고 싶어 하다 for another person's wants."),
        eulDefinition("personalWillPreference", "Personal Will / Preference", "(으)ㄹ래", "래", "Creates (으)ㄹ래."),
        simpleAppendDefinition("decidedPlanBase", "Decided / Planned", "기로 했다", "기로 했다", "Creates 기로 했다."),
        euryeoDefinition("tentativePlanBase", "Tentative Plan", "(으)려고 하다", "Creates (으)려고 하다."),
        aeoDefinition("obligationHadaBase", "Obligation", "아/어야 하다", "야 하다", "Creates 아/어야 하다."),
        aeoDefinition("obligationDoedaBase", "Requirement", "아/어야 되다", "야 되다", "Creates 아/어야 되다."),
        aeoDefinition("doForSomeoneBase", "Do For Someone", "아/어 주다", " 주다", "Creates 아/어 주다."),
        aeoDefinition("politeRequestJuseyo", "Polite Request", "아/어 주세요", " 주세요", "Creates 아/어 주세요."),
        simpleAppendDefinition("realizationGun", "Realization", "군", "군", "Creates 군."),
        simpleAppendDefinition("reactionNe", "Reaction / Impression", "네", "네", "Creates 네."),
        simpleAppendDefinition("prohibitionBase", "Prohibition", "지 말다", "지 말다", "Creates 지 말다."),
        aeoDefinition("becomeChangeBase", "Become / Get", "아/어지다", "지다", "Creates 아/어지다."),
        aeoDefinition("permissionPolite", "Permission", "아/어도 돼요", "도 돼요", "Creates 아/어도 돼요."),
        aeoDefinition("offerHelpPolite", "Offer Help", "아/어 줄게요", " 줄게요", "Creates 아/어 줄게요."),
        aeoDefinition("tryDoingBase", "Try Doing", "아/어 보다", " 보다", "Creates 아/어 보다."),
        aeoDefinition("triedExperienceBase", "Tried / Experienced", "아/어 봤다", " 봤다", "Creates 아/어 봤다."),
        simpleAppendDefinition("confirmationJiyo", "Confirmation", "지요", "지요", "Creates 지요."),
        simpleAppendDefinition("confirmationJyo", "Confirmation Short", "죠", "죠", "Creates 죠."),
        aeoDefinition("finishCompletelyBase", "Finish / End Up Doing", "아/어 버리다", " 버리다", "Creates 아/어 버리다."),
        simpleAppendDefinition("becomeNaturallyBase", "Become Naturally", "게 되다", "게 되다", "Creates 게 되다."),
        eulDefinition("canDoBase", "Can Do", "(으)ㄹ 수 있다", " 수 있다", "Creates (으)ㄹ 수 있다."),
        eulDefinition("cannotDoBase", "Cannot Do", "(으)ㄹ 수 없다", " 수 없다", "Creates (으)ㄹ 수 없다."),
        eulDefinition("possibleMightBase", "Might / Possibly", "(으)ㄹ 수도 있다", " 수도 있다", "Creates (으)ㄹ 수도 있다."),
        simpleAppendDefinition("uncertainObservationBase", "Seems / I Think", "는 것 같다", "는 것 같다", "Creates 는 것 같다 for action observations.", "conjugation", ["Action"]),
        eulDefinition("predictionGuessBase", "Prediction Guess", "(으)ㄹ 것 같다", " 것 같다", "Creates (으)ㄹ 것 같다."),
        simpleAppendDefinition("looksLikeBase", "Looks Like", "나 보다", "나 보다", "Creates 나 보다."),
        simpleAppendDefinition("whileDoingRealization", "Realization While Doing", "다 보니까", "다 보니까", "Creates 다 보니까."),
        simpleAppendDefinition("quotedDescriptiveStatement", "Statement Quotative", "다고 하다", "다고 하다", "Descriptive statement quotative.", "quotative", ["DescriptiveState"]),
        {
            id: "quotedNounStatement",
            label: "Noun Statement Quotative",
            korean: "(이)라고 하다",
            kind: "quotative",
            canChangeHostWord: true,
            notes: "Noun statement quotative.",
            rules: [
                {
                    id: "has-batchim",
                    priority: 10,
                    conditions: [
                        { target: "currentSlot", type: "categoryIs", values: nounLikeCategories },
                        { target: "currentSlot", type: "hasBatchim", value: true },
                    ],
                    operations: [{ target: "currentSlot", type: "append", value: "이라고 하다" }],
                    notes: "Batchim noun takes 이라고 하다.",
                },
                {
                    id: "no-batchim",
                    priority: 20,
                    conditions: [
                        { target: "currentSlot", type: "categoryIs", values: nounLikeCategories },
                        { target: "currentSlot", type: "hasBatchim", value: false },
                    ],
                    operations: [{ target: "currentSlot", type: "append", value: "라고 하다" }],
                    notes: "No-batchim noun takes 라고 하다.",
                },
            ],
        },
        {
            id: "quotedPastStatement",
            label: "Past Statement Quotative",
            korean: "았/었다고 하다",
            kind: "quotative",
            canChangeHostWord: true,
            notes: "Past statement quotative such as 갔다고 하다.",
            rules: [
                {
                    id: "default",
                    priority: 100,
                    conditions: [{ target: "currentSlot", type: "categoryIs", values: predicateCategories }],
                    operations: [
                        { target: "currentSlot", type: "removeEnding", value: "다" },
                        { target: "currentSlot", type: "applyAEO", suffix: "" },
                        { target: "currentSlot", type: "attachFinalConsonant", value: "ㅆ" },
                        { target: "currentSlot", type: "append", value: "다고 하다" },
                    ],
                    notes: "가다 -> 갔다고 하다.",
                },
            ],
        },
        {
            id: "quotedActionPresentStatement",
            label: "Action Present Statement Quotative",
            korean: "ㄴ/는다고 하다",
            kind: "quotative",
            canChangeHostWord: true,
            notes: "Action present statement quotative such as 간다고 하다.",
            rules: [
                {
                    id: "rieul-batchim",
                    priority: 10,
                    conditions: [
                        { target: "currentSlot", type: "categoryIs", values: ["Action"] },
                        { target: "currentSlot", type: "finalBatchimIs", values: ["ㄹ"] },
                    ],
                    operations: [
                        { target: "currentSlot", type: "removeEnding", value: "다" },
                        { target: "currentSlot", type: "removeFinalBatchim", value: "ㄹ" },
                        { target: "currentSlot", type: "attachFinalConsonant", value: "ㄴ" },
                        { target: "currentSlot", type: "append", value: "다고 하다" },
                    ],
                    notes: "살다 -> 산다고 하다.",
                },
                {
                    id: "no-batchim",
                    priority: 20,
                    conditions: [
                        { target: "currentSlot", type: "categoryIs", values: ["Action"] },
                        { target: "currentSlot", type: "hasBatchim", value: false },
                    ],
                    operations: [
                        { target: "currentSlot", type: "removeEnding", value: "다" },
                        { target: "currentSlot", type: "attachFinalConsonant", value: "ㄴ" },
                        { target: "currentSlot", type: "append", value: "다고 하다" },
                    ],
                    notes: "가다 -> 간다고 하다.",
                },
                {
                    id: "has-batchim",
                    priority: 30,
                    conditions: [
                        { target: "currentSlot", type: "categoryIs", values: ["Action"] },
                        { target: "currentSlot", type: "hasBatchim", value: true },
                    ],
                    operations: [
                        { target: "currentSlot", type: "removeEnding", value: "다" },
                        { target: "currentSlot", type: "append", value: "는다고 하다" },
                    ],
                    notes: "먹다 -> 먹는다고 하다.",
                },
            ],
        },
        eulDefinition("quotedFutureStatement", "Future Statement Quotative", "(으)ㄹ 거라고 하다", " 거라고 하다", "Future statement quotative such as 갈 거라고 하다.", "quotative"),
        simpleAppendDefinition("quotedQuestionNyago", "Question Quotative", "냐고 하다", "냐고 하다", "Question quotative.", "quotative"),
        simpleAppendDefinition("quotedQuestionEunyago", "Question Quotative Formal", "으냐고 하다", "으냐고 하다", "으냐고 하다 question quotative.", "quotative"),
        eulDefinition("quotedCommand", "Command Quotative", "(으)라고 하다", "라고 하다", "Command quotative.", "quotative"),
        simpleAppendDefinition("quotedSuggestion", "Suggestion Quotative", "자고 하다", "자고 하다", "Suggestion quotative.", "quotative", ["Action"]),
        aeoDefinition("quotedRequest", "Request Quotative", "아/어 달라고 하다", " 달라고 하다", "Request quotative.", "quotative"),
        simpleAppendDefinition("quotedIntentionWill", "Intention / Will Quotative", "겠다고 하다", "겠다고 하다", "Intention or will quotative.", "quotative"),
        simpleAppendDefinition("reassertionDagoYo", "Statement Reassertion", "다고요", "다고요", "Statement reassertion.", "quotative", ["DescriptiveState"]),
        simpleAppendDefinition("reassertionRagoYo", "Noun Reassertion", "라고요", "라고요", "Noun reassertion.", "quotative", nounLikeCategories),
        simpleAppendDefinition("reassertionNyagoYo", "Question Reassertion", "냐고요", "냐고요", "Question reassertion.", "quotative"),
        {
            id: "thinkStatement",
            label: "I Think That",
            korean: "(으)ㄴ/는다고 생각하다",
            kind: "quotative",
            canChangeHostWord: true,
            notes: "Thought statement form for actions and descriptive states.",
            rules: [
                {
                    id: "descriptive-default",
                    priority: 10,
                    conditions: [{ target: "currentSlot", type: "categoryIs", values: ["DescriptiveState"] }],
                    operations: [
                        { target: "currentSlot", type: "removeEnding", value: "다" },
                        { target: "currentSlot", type: "append", value: "다고 생각하다" },
                    ],
                    notes: "좋다 -> 좋다고 생각하다.",
                },
                {
                    id: "action-rieul-batchim",
                    priority: 20,
                    conditions: [
                        { target: "currentSlot", type: "categoryIs", values: ["Action"] },
                        { target: "currentSlot", type: "finalBatchimIs", values: ["ㄹ"] },
                    ],
                    operations: [
                        { target: "currentSlot", type: "removeEnding", value: "다" },
                        { target: "currentSlot", type: "removeFinalBatchim", value: "ㄹ" },
                        { target: "currentSlot", type: "attachFinalConsonant", value: "ㄴ" },
                        { target: "currentSlot", type: "append", value: "다고 생각하다" },
                    ],
                    notes: "살다 -> 산다고 생각하다.",
                },
                {
                    id: "action-no-batchim",
                    priority: 30,
                    conditions: [
                        { target: "currentSlot", type: "categoryIs", values: ["Action"] },
                        { target: "currentSlot", type: "hasBatchim", value: false },
                    ],
                    operations: [
                        { target: "currentSlot", type: "removeEnding", value: "다" },
                        { target: "currentSlot", type: "attachFinalConsonant", value: "ㄴ" },
                        { target: "currentSlot", type: "append", value: "다고 생각하다" },
                    ],
                    notes: "가다 -> 간다고 생각하다.",
                },
                {
                    id: "action-has-batchim",
                    priority: 40,
                    conditions: [
                        { target: "currentSlot", type: "categoryIs", values: ["Action"] },
                        { target: "currentSlot", type: "hasBatchim", value: true },
                    ],
                    operations: [
                        { target: "currentSlot", type: "removeEnding", value: "다" },
                        { target: "currentSlot", type: "append", value: "는다고 생각하다" },
                    ],
                    notes: "먹다 -> 먹는다고 생각하다.",
                },
            ],
        },
    ],
    configLists: {
        morphemeCategories: ["DegreeAdverb", "Particle", "FrequencyAdverb", "Pronoun"],
        slotRoles: ["DegreeModifier", "ParticleMarker", "Frequency", "Subject"],
        tags: [
            "aeo",
            "alteration",
            "common",
            "first_person",
            "plural",
            "pronoun",
            "singular",
            "conversation",
            "degree_adverb",
            "emphasis",
            "functional",
            "grammar_default",
            "high_degree",
            "low_degree",
            "medium_high_degree",
            "particle",
            "permission",
            "quotative",
            "request",
            "softener",
            "spoken",
            "topic_particle",
            "subject_particle",
            "location_particle",
        ],
    },
};
