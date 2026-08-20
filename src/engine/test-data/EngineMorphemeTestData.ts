import { EngineMorpheme } from "../structure/engine-morpheme/EngineMorpheme";
import { engineDefaultImportPayload } from "../defaults/EngineDefaultImportPayload";

const baseEngineMorphemeTestData: EngineMorpheme[] = [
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
        "hand",
        "손",
        "hand",
        "Object",
        ["body_part", "instrument_host", "batchim_not_rieul"],
        true,
        true,
        "neutral",
        "Object noun for 으로/로 particle testing."
    ),
    new EngineMorpheme(
        "foot",
        "발",
        "foot",
        "Object",
        ["body_part", "instrument_host", "rieul_batchim"],
        true,
        true,
        "neutral",
        "Object noun ending in ㄹ for 으로/로 particle testing."
    ),
    new EngineMorpheme(
        "car",
        "차",
        "car",
        "Object",
        ["vehicle", "instrument_host", "no_batchim"],
        true,
        false,
        "neutral",
        "Object noun without batchim for 으로/로 particle testing."
    ),
    new EngineMorpheme(
        "instrumental_direction_particle",
        "으로",
        "by",
        "Particle",
        ["instrumental_direction_particle"],
        true,
        false,
        "neutral",
        "Placeholder particle resolved by the instrumentalDirectionParticle alteration."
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
        "cold",
        "춥다",
        "cold",
        "DescriptiveState",
        ["weather_state", "bieup_irregular"],
        true,
        true,
        "neutral",
        "ㅂ-irregular descriptive state for alteration testing."
    ),
    new EngineMorpheme(
        "listen",
        "듣다",
        "listen",
        "Action",
        ["hearing_action", "digeut_irregular"],
        true,
        true,
        "neutral",
        "ㄷ-irregular action for alteration testing."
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
        "Native Korean quantity form for counted phrases.",
        [],
        "native",
        2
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
        "Native Korean quantity form for counted phrases.",
        [],
        "native",
        3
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

export const engineMorphemeTestData: EngineMorpheme[] = mergeMorphemes([
    ...baseEngineMorphemeTestData,
    ...engineDefaultImportPayload.morphemes,
]);

function mergeMorphemes(morphemes: EngineMorpheme[]): EngineMorpheme[] {
    const morphemesById = new Map<string, EngineMorpheme>();

    for (const morpheme of morphemes) {
        morphemesById.set(morpheme.getId(), morpheme);
    }

    return [...morphemesById.values()];
}
