import { EnginePattern } from "../structure/engine-pattern/EnginePattern";
import { EngineSlot } from "../structure/engine-slot/EngineSlot";

/* Every first-person pattern needs the same pair, so it is built once here: the pronoun a
register profile selects, and the topic particle that agrees with whichever pronoun won. The
particle is referenced only from the Korean template — its English gloss is a label, not a word,
so leaving it out of the English side is what keeps it from leaking there. */
function firstPersonSubjectSlots(): EngineSlot[] {
    return [
        new EngineSlot({
            id: "subject",
            category: "Pronoun",
            role: "Subject",
            allowedTags: ["first_person"],
            notes: "First person pronoun, chosen by register.",
        }),
        new EngineSlot({
            id: "subjectParticle",
            category: "Particle",
            role: "ParticleMarker",
            allowedTags: ["topic_particle"],
            linkedSlotId: "subject",
            alterationDefinitionIds: ["topicParticle"],
            notes: "Topic particle agreeing with the pronoun's batchim.",
        }),
    ];
}

export const enginePatternTestData: EnginePattern[] = [
    new EnginePattern(
        "likeDrinkWithOptionalDegree",
        "Preference",
        "{subject}{subjectParticle} {likedDrink} {degree} 좋아해요",
        "{subject} {degree} like {likedDrink}",
        [
            ...firstPersonSubjectSlots(),
            new EngineSlot({
                id: "likedDrink",
                category: "Drink",
                role: "Object",
                notes: "The drink being liked.",
            }),
            new EngineSlot({
                id: "degree",
                category: "DegreeAdverb",
                role: "DegreeModifier",
                isRequired: false,
                chanceToInclude: 0.35,
                notes: "Optional degree adverb for variation.",
            }),
        ],
        true,
        ["preference", "beginner", "optional_slot"],
        "Basic preference pattern with an optional degree modifier."
    ),
    new EnginePattern(
        "describePersonWithAttributiveState",
        "Location",
        "그 {description} {person}은 {location}에 있어요",
        "That {description} {person} is {location}",
        [
            new EngineSlot({
                id: "description",
                category: "DescriptiveState",
                role: "AttributiveModifier",
                allowedTags: ["person_compatible"],
                alterationDefinitionIds: ["attributivePresent"],
                notes: "Description used before a noun, like 예쁜 사람.",
            }),
            new EngineSlot({
                id: "person",
                category: "Person",
                role: "Subject",
                notes: "The person being described.",
            }),
            new EngineSlot({
                id: "location",
                category: "LocationDirection",
                role: "Location",
                allowedTags: ["location"],
                notes: "Where the person is.",
            }),
        ],
        true,
        ["description", "location", "attributive_modifier"],
        "Tests using a descriptive state as a noun modifier."
    ),
    new EnginePattern(
        "requestCountedDrink",
        "Request",
        "{countedNoun} {countedQuantity} {counterClassifier} 주세요",
        "Please give me {countedQuantity} {counterClassifier} of {countedNoun}",
        [
            new EngineSlot({
                id: "countedNoun",
                category: "Drink",
                role: "CountedNoun",
                allowedTags: ["drink_counter"],
                notes: "Drink noun that determines which counter should be used.",
            }),
            new EngineSlot({
                id: "countedQuantity",
                category: "Quantity",
                role: "CountedQuantity",
                allowedTags: ["counted_quantity"],
                requiredNumberSystem: "native",
                minNumericValue: 1,
                maxNumericValue: 99,
                notes: "Quantity used in a counted noun phrase.",
            }),
            new EngineSlot({
                id: "counterClassifier",
                category: "Counter",
                role: "CounterClassifier",
                allowedTags: ["drink_counter"],
                linkedSlotId: "countedNoun",
                requiresSlotId: "countedQuantity",
                fallbackMorphemeId: "counter_generic",
                notes: "Counter chosen based on the counted noun, and dropped with its quantity.",
            }),
        ],
        true,
        ["request", "counter", "spoken"],
        "Tests counted noun phrase generation with linked counter selection."
    ),
    new EnginePattern(
        "discourseMarkerPreference",
        "Preference",
        "{discourseMarker}, {subject}{subjectParticle} {likedDrink} 좋아해요",
        "{discourseMarker}, {subject} like {likedDrink}",
        [
            ...firstPersonSubjectSlots(),
            new EngineSlot({
                id: "discourseMarker",
                category: "Interjection",
                role: "DiscourseMarker",
                isRequired: false,
                chanceToInclude: 0.5,
                allowedTags: ["discourse_marker"],
                notes: "Optional spoken filler or discourse marker.",
            }),
            new EngineSlot({
                id: "likedDrink",
                category: "Drink",
                role: "Object",
                notes: "The drink being liked.",
            }),
        ],
        true,
        ["preference", "spoken", "discourse_marker"],
        "Tests optional conversation filler behavior."
    ),
    new EnginePattern(
        "listenPolitePresent",
        "BasicStatement",
        "{subject}{subjectParticle} 음악을 {action}",
        "{subject} {action} to music",
        [
            ...firstPersonSubjectSlots(),
            new EngineSlot({
                id: "action",
                category: "Action",
                role: "PredicateAction",
                allowedTags: ["hearing_action"],
                alterationDefinitionIds: ["politePresent"],
                notes: "ㄷ-irregular present polite alteration test.",
            }),
        ],
        true,
        ["alteration", "digeut_irregular"],
        "Tests 듣다 -> 들어요."
    ),
    new EnginePattern(
        "coldBecomingProgressivePast",
        "Progressive",
        "날씨가 {state}",
        "The weather was getting {state}",
        [
            new EngineSlot({
                id: "state",
                category: "DescriptiveState",
                role: "PredicateState",
                allowedTags: ["weather_state"],
                alterationDefinitionIds: ["becomingProgressivePastPolite"],
                notes: "ㅂ-irregular becoming progressive past alteration test.",
            }),
        ],
        true,
        ["alteration", "bieup_irregular", "progressive"],
        "Tests 춥다 -> 추워지고 있었어요."
    ),
    new EnginePattern(
        "instrumentParticleHand",
        "BasicStatement",
        "{tool}{particle} 만들어요",
        "I make it by {tool}",
        [
            new EngineSlot({
                id: "tool",
                category: "Object",
                role: "Object",
                allowedTags: ["batchim_not_rieul"],
                notes: "Host noun ending with batchim that is not ㄹ.",
            }),
            new EngineSlot({
                id: "particle",
                category: "Particle",
                role: "ParticleMarker",
                allowedTags: ["instrumental_direction_particle"],
                linkedSlotId: "tool",
                alterationDefinitionIds: ["instrumentalDirectionParticle"],
                notes: "Particle selected from linked host noun.",
            }),
        ],
        true,
        ["alteration", "particle", "instrumental_direction"],
        "Tests 손 + 으로/로 -> 손으로."
    ),
    new EnginePattern(
        "instrumentParticleFoot",
        "BasicStatement",
        "{tool}{particle} 가요",
        "I go by {tool}",
        [
            new EngineSlot({
                id: "tool",
                category: "Object",
                role: "Object",
                allowedTags: ["rieul_batchim"],
                notes: "Host noun ending with ㄹ batchim.",
            }),
            new EngineSlot({
                id: "particle",
                category: "Particle",
                role: "ParticleMarker",
                allowedTags: ["instrumental_direction_particle"],
                linkedSlotId: "tool",
                alterationDefinitionIds: ["instrumentalDirectionParticle"],
                notes: "Particle selected from linked host noun.",
            }),
        ],
        true,
        ["alteration", "particle", "instrumental_direction"],
        "Tests 발 + 으로/로 -> 발로."
    ),
    new EnginePattern(
        "instrumentParticleCar",
        "BasicStatement",
        "{tool}{particle} 가요",
        "I go by {tool}",
        [
            new EngineSlot({
                id: "tool",
                category: "Object",
                role: "Object",
                allowedTags: ["no_batchim"],
                notes: "Host noun without batchim.",
            }),
            new EngineSlot({
                id: "particle",
                category: "Particle",
                role: "ParticleMarker",
                allowedTags: ["instrumental_direction_particle"],
                linkedSlotId: "tool",
                alterationDefinitionIds: ["instrumentalDirectionParticle"],
                notes: "Particle selected from linked host noun.",
            }),
        ],
        true,
        ["alteration", "particle", "instrumental_direction"],
        "Tests 차 + 으로/로 -> 차로."
    ),
];
