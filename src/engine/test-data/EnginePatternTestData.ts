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
                "Description used before a noun, like 예쁜 사람."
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
                "Quantity used in a counted noun phrase."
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
];
