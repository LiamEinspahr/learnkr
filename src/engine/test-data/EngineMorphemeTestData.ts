import { EngineMorpheme } from "../structure/engine-morpheme/EngineMorpheme";

export const engineMorphemeTestData: EngineMorpheme[] = [
    new EngineMorpheme(
        "coffee",
        "커피",
        "coffee",
        "Drink",
        ["drink", "cafe_related", "drink_counter"],
        true,
        false,
        "neutral",
        "Basic drink noun for preference and counter patterns."
    ),
    new EngineMorpheme(
        "water",
        "물",
        "water",
        "Drink",
        ["drink", "basic", "drink_counter"],
        true,
        true,
        "neutral",
        "Basic drink noun with batchim."
    ),
    new EngineMorpheme(
        "bread",
        "빵",
        "bread",
        "Food",
        ["food", "snack", "bakery"],
        true,
        true,
        "neutral",
        "Simple food noun."
    ),
    new EngineMorpheme(
        "book",
        "책",
        "book",
        "Object",
        ["object", "book_counter", "school_related"],
        true,
        true,
        "neutral",
        "Object noun for testing book counters."
    ),
    new EngineMorpheme(
        "person",
        "사람",
        "person",
        "Person",
        ["person", "person_counter"],
        true,
        true,
        "neutral",
        "General person noun."
    ),
    new EngineMorpheme(
        "really",
        "진짜",
        "really",
        "DegreeAdverb",
        ["emphasis", "casual"],
        true,
        false,
        "casual",
        "Common spoken degree adverb."
    ),
    new EngineMorpheme(
        "a_little",
        "조금",
        "a little",
        "DegreeAdverb",
        ["low_degree", "softener"],
        true,
        true,
        "neutral",
        "Useful optional degree modifier."
    ),
    new EngineMorpheme(
        "pretty",
        "예쁘다",
        "pretty",
        "DescriptiveState",
        ["appearance", "person_compatible", "object_compatible"],
        true,
        false,
        "neutral",
        "Descriptive state that can become attributive or predicative later."
    ),
    new EngineMorpheme(
        "here",
        "여기",
        "here",
        "LocationDirection",
        ["near_speaker", "location"],
        true,
        false,
        "neutral",
        "Common location expression."
    ),
    new EngineMorpheme(
        "well",
        "음",
        "well",
        "Interjection",
        ["hesitation", "thinking", "discourse_marker"],
        true,
        true,
        "neutral",
        "Conversation filler for hesitation."
    ),
    new EngineMorpheme(
        "anyway",
        "아무튼",
        "anyway",
        "Interjection",
        ["topic_shift", "return_to_topic", "discourse_marker"],
        true,
        true,
        "neutral",
        "Conversation marker for changing or returning to a topic."
    ),
    new EngineMorpheme(
        "two",
        "두",
        "two",
        "Quantity",
        ["native_number", "counted_quantity"],
        true,
        false,
        "neutral",
        "Native Korean quantity form for counted phrases."
    ),
    new EngineMorpheme(
        "three",
        "세",
        "three",
        "Quantity",
        ["native_number", "counted_quantity"],
        true,
        false,
        "neutral",
        "Native Korean quantity form for counted phrases."
    ),
    new EngineMorpheme(
        "counter_cup",
        "잔",
        "cup",
        "Counter",
        ["drink_counter", "container_counter"],
        true,
        true,
        "neutral",
        "Counter for drinks."
    ),
    new EngineMorpheme(
        "counter_book",
        "권",
        "volume",
        "Counter",
        ["book_counter"],
        true,
        true,
        "neutral",
        "Counter for books."
    ),
    new EngineMorpheme(
        "counter_person",
        "명",
        "person",
        "Counter",
        ["person_counter"],
        true,
        true,
        "neutral",
        "Neutral counter for people."
    ),
    new EngineMorpheme(
        "counter_generic",
        "개",
        "item",
        "Counter",
        ["generic_object_counter"],
        true,
        false,
        "neutral",
        "Fallback counter for generic objects."
    ),
];
