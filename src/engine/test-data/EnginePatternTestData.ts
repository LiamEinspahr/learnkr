import { EnginePattern } from "../structure/engine-pattern/EnginePattern";
import { EngineSlot } from "../structure/engine-slot/EngineSlot";

export const enginePatternTestData: EnginePattern[] = [
    new EnginePattern(
        "likeDrinkWithOptionalDegree",
        "Preference",
        "저는 {likedDrink} {degree} 좋아해요",
        "I {degree} like {likedDrink}",
        [
            new EngineSlot(
                "likedDrink",
                "Drink",
                "Object",
                true,
                [],
                [],
                1,
                null,
                null,
                "The drink being liked."
            ),
            new EngineSlot(
                "degree",
                "DegreeAdverb",
                "DegreeModifier",
                false,
                [],
                [],
                0.35,
                null,
                null,
                "Optional degree adverb for variation."
            ),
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
            new EngineSlot(
                "description",
                "DescriptiveState",
                "AttributiveModifier",
                true,
                ["person_compatible"],
                [],
                1,
                null,
                null,
                "Description used before a noun, like 예쁜 사람.",
                "attributivePresent"
            ),
            new EngineSlot(
                "person",
                "Person",
                "Subject",
                true,
                [],
                [],
                1,
                null,
                null,
                "The person being described."
            ),
            new EngineSlot(
                "location",
                "LocationDirection",
                "Location",
                true,
                ["location"],
                [],
                1,
                null,
                null,
                "Where the person is."
            ),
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
            new EngineSlot(
                "countedNoun",
                "Drink",
                "CountedNoun",
                true,
                ["drink_counter"],
                [],
                1,
                null,
                null,
                "Drink noun that determines which counter should be used."
            ),
            new EngineSlot(
                "countedQuantity",
                "Quantity",
                "CountedQuantity",
                true,
                ["counted_quantity"],
                [],
                1,
                null,
                null,
                "Quantity used in a counted noun phrase.",
                [],
                "native",
                1,
                99
            ),
            new EngineSlot(
                "counterClassifier",
                "Counter",
                "CounterClassifier",
                true,
                ["drink_counter"],
                [],
                1,
                "countedNoun",
                "counter_generic",
                "Counter chosen based on the counted noun."
            ),
        ],
        true,
        ["request", "counter", "spoken"],
        "Tests counted noun phrase generation with linked counter selection."
    ),
    new EnginePattern(
        "discourseMarkerPreference",
        "Preference",
        "{discourseMarker}, 저는 {likedDrink} 좋아해요",
        "{discourseMarker}, I like {likedDrink}",
        [
            new EngineSlot(
                "discourseMarker",
                "Interjection",
                "DiscourseMarker",
                false,
                ["discourse_marker"],
                [],
                0.5,
                null,
                null,
                "Optional spoken filler or discourse marker."
            ),
            new EngineSlot(
                "likedDrink",
                "Drink",
                "Object",
                true,
                [],
                [],
                1,
                null,
                null,
                "The drink being liked."
            ),
        ],
        true,
        ["preference", "spoken", "discourse_marker"],
        "Tests optional conversation filler behavior."
    ),
    new EnginePattern(
        "listenPolitePresent",
        "BasicStatement",
        "저는 음악을 {action}",
        "I {action} to music",
        [
            new EngineSlot(
                "action",
                "Action",
                "PredicateAction",
                true,
                ["hearing_action"],
                [],
                1,
                null,
                null,
                "ㄷ-irregular present polite alteration test.",
                "politePresent"
            ),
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
            new EngineSlot(
                "state",
                "DescriptiveState",
                "PredicateState",
                true,
                ["weather_state"],
                [],
                1,
                null,
                null,
                "ㅂ-irregular becoming progressive past alteration test.",
                "becomingProgressivePastPolite"
            ),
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
            new EngineSlot(
                "tool",
                "Object",
                "Object",
                true,
                ["batchim_not_rieul"],
                [],
                1,
                null,
                null,
                "Host noun ending with batchim that is not ㄹ."
            ),
            new EngineSlot(
                "particle",
                "Particle",
                "ParticleMarker",
                true,
                ["instrumental_direction_particle"],
                [],
                1,
                "tool",
                null,
                "Particle selected from linked host noun.",
                "instrumentalDirectionParticle"
            ),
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
            new EngineSlot(
                "tool",
                "Object",
                "Object",
                true,
                ["rieul_batchim"],
                [],
                1,
                null,
                null,
                "Host noun ending with ㄹ batchim."
            ),
            new EngineSlot(
                "particle",
                "Particle",
                "ParticleMarker",
                true,
                ["instrumental_direction_particle"],
                [],
                1,
                "tool",
                null,
                "Particle selected from linked host noun.",
                "instrumentalDirectionParticle"
            ),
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
            new EngineSlot(
                "tool",
                "Object",
                "Object",
                true,
                ["no_batchim"],
                [],
                1,
                null,
                null,
                "Host noun without batchim."
            ),
            new EngineSlot(
                "particle",
                "Particle",
                "ParticleMarker",
                true,
                ["instrumental_direction_particle"],
                [],
                1,
                "tool",
                null,
                "Particle selected from linked host noun.",
                "instrumentalDirectionParticle"
            ),
        ],
        true,
        ["alteration", "particle", "instrumental_direction"],
        "Tests 차 + 으로/로 -> 차로."
    ),
];
