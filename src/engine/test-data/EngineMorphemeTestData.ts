import { EngineMorpheme } from "../structure/engine-morpheme/EngineMorpheme";
import { engineDefaultImportPayload } from "../defaults/EngineDefaultImportPayload";

const baseEngineMorphemeTestData: EngineMorpheme[] = [
    new EngineMorpheme({ id: "coffee", korean: "커피", english: "coffee", category: "Drink", tags: ["drink", "cafe_related", "drink_counter"], isEnabled: true, notes: "Basic drink noun for preference and counter patterns." }),
    new EngineMorpheme({ id: "water", korean: "물", english: "water", category: "Drink", tags: ["drink", "basic", "drink_counter"], isEnabled: true, notes: "Basic drink noun with batchim." }),
    new EngineMorpheme({ id: "bread", korean: "빵", english: "bread", category: "Food", tags: ["food", "snack", "bakery"], isEnabled: true, notes: "Simple food noun." }),
    new EngineMorpheme({ id: "book", korean: "책", english: "book", category: "Object", tags: ["object", "book_counter", "school_related"], isEnabled: true, notes: "Object noun for testing book counters." }),
    /* instrumental_direction_particle is here for the same reason the pronouns carry
    topic_particle: link agreement intersects tag lists, so a host has to name the particle it
    takes or the particle slot finds nothing to agree with and drops. */
    new EngineMorpheme({ id: "hand", korean: "손", english: "hand", category: "Object", tags: ["body_part", "instrument_host", "batchim_not_rieul", "instrumental_direction_particle"], isEnabled: true, notes: "Object noun for 으로/로 particle testing." }),
    new EngineMorpheme({ id: "foot", korean: "발", english: "foot", category: "Object", tags: ["body_part", "instrument_host", "rieul_batchim", "instrumental_direction_particle"], isEnabled: true, notes: "Object noun ending in ㄹ for 으로/로 particle testing." }),
    new EngineMorpheme({ id: "car", korean: "차", english: "car", category: "Object", tags: ["vehicle", "instrument_host", "no_batchim", "instrumental_direction_particle"], isEnabled: true, notes: "Object noun without batchim for 으로/로 particle testing." }),
    new EngineMorpheme({ id: "instrumental_direction_particle", korean: "으로", english: "by", category: "Particle", tags: ["instrumental_direction_particle"], isEnabled: true, notes: "Placeholder particle resolved by the instrumentalDirectionParticle alteration." }),
    new EngineMorpheme({ id: "person", korean: "사람", english: "person", category: "Person", tags: ["person", "person_counter"], isEnabled: true, notes: "General person noun." }),
    new EngineMorpheme({ id: "really", korean: "진짜", english: "really", category: "DegreeAdverb", tags: ["emphasis", "casual"], formalities: ["casual"], isEnabled: true, notes: "Common spoken degree adverb." }),
    new EngineMorpheme({ id: "a_little", korean: "조금", english: "a little", category: "DegreeAdverb", tags: ["low_degree", "softener"], isEnabled: true, notes: "Useful optional degree modifier." }),
    new EngineMorpheme({ id: "pretty", korean: "예쁘다", english: "pretty", category: "DescriptiveState", tags: ["appearance", "person_compatible", "object_compatible"], isEnabled: true, notes: "Descriptive state that can become attributive or predicative later." }),
    new EngineMorpheme({ id: "cold", korean: "춥다", english: "cold", category: "DescriptiveState", tags: ["weather_state", "bieup_irregular"], isEnabled: true, notes: "ㅂ-irregular descriptive state for alteration testing." }),
    new EngineMorpheme({ id: "listen", korean: "듣다", english: "listen", category: "Action", tags: ["hearing_action", "digeut_irregular"], isEnabled: true, notes: "ㄷ-irregular action for alteration testing." }),
    new EngineMorpheme({ id: "here", korean: "여기", english: "here", category: "LocationDirection", tags: ["near_speaker", "location"], isEnabled: true, notes: "Common location expression." }),
    new EngineMorpheme({ id: "well", korean: "음", english: "well", category: "Interjection", tags: ["hesitation", "thinking", "discourse_marker"], isEnabled: true, notes: "Conversation filler for hesitation." }),
    new EngineMorpheme({ id: "anyway", korean: "아무튼", english: "anyway", category: "Interjection", tags: ["topic_shift", "return_to_topic", "discourse_marker"], isEnabled: true, notes: "Conversation marker for changing or returning to a topic." }),
    new EngineMorpheme({ id: "two", korean: "두", english: "two", category: "Quantity", tags: ["native_number", "counted_quantity"], isEnabled: true, numberSystem: "native", numericValue: 2, notes: "Native Korean quantity form for counted phrases." }),
    new EngineMorpheme({ id: "three", korean: "세", english: "three", category: "Quantity", tags: ["native_number", "counted_quantity"], isEnabled: true, numberSystem: "native", numericValue: 3, notes: "Native Korean quantity form for counted phrases." }),
    new EngineMorpheme({ id: "counter_cup", korean: "잔", english: "cup", category: "Counter", tags: ["drink_counter", "container_counter"], isEnabled: true, notes: "Counter for drinks." }),
    new EngineMorpheme({ id: "counter_book", korean: "권", english: "volume", category: "Counter", tags: ["book_counter"], isEnabled: true, notes: "Counter for books." }),
    new EngineMorpheme({ id: "counter_person", korean: "명", english: "person", category: "Counter", tags: ["person_counter"], isEnabled: true, notes: "Neutral counter for people." }),
    new EngineMorpheme({ id: "counter_generic", korean: "개", english: "item", category: "Counter", tags: ["generic_object_counter"], isEnabled: true, notes: "Fallback counter for generic objects." }),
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
