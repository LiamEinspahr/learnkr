import { EngineGenerator } from "../cycle/engine-generator/EngineGenerator";
import { EngineOrchestrator } from "../cycle/engine-orchestrator/EngineOrchestrator";
import { EngineStructure } from "../structure/EngineStructure";
import { getEligibleMorphemesForSlot } from "../structure/engine-slot/EngineSlotEligibility";
import { EngineMorpheme } from "../structure/engine-morpheme/EngineMorpheme";
import { EnginePattern } from "../structure/engine-pattern/EnginePattern";
import { EngineGenerationProfile } from "../structure/engine-generation-profile/EngineGenerationProfile";
import {
    doesProfileAllowMorpheme,
    doesProfileAllowPattern,
} from "../structure/engine-generation-profile/EngineGenerationProfileFilter";
import { EngineSlot } from "../structure/engine-slot/EngineSlot";
import { EngineVariationControl, type EngineHideMode } from "../structure/engine-variation-control/EngineVariationControl";
import { defaultEngineStructure } from "../defaults/DefaultEngineStructure";
import { defaultEngineAlterationDefinitions } from "../defaults/DefaultEngineAlterationDefinitions";
import { EngineAlteration } from "../cycle/engine-alteration/EngineAlteration";
import { createSeededRandom } from "../../lib/seededRandom";

const generator = new EngineGenerator(
    "featureTestGenerator",
    "Generator for feature-control demos."
);

const featureDemoMorphemes: EngineMorpheme[] = [
    ...defaultEngineStructure.getMorphemes(),
    new EngineMorpheme({ id: "tea", korean: "차", english: "tea", category: "Drink", tags: ["drink", "cafe_related", "drink_counter"], isEnabled: true, naturalnessTags: ["common_spoken", "learner_friendly"], notes: "Feature demo cafe drink." }),
    new EngineMorpheme({ id: "juice", korean: "주스", english: "juice", category: "Drink", tags: ["drink", "cafe_related", "drink_counter"], isEnabled: true, naturalnessTags: ["common_spoken", "learner_friendly"], notes: "Feature demo cafe drink." }),
    new EngineMorpheme({ id: "latte", korean: "라떼", english: "latte", category: "Drink", tags: ["drink", "cafe_related", "drink_counter", "casual"], isEnabled: true, naturalnessTags: ["natural_casual"], notes: "Feature demo cafe drink." }),
    new EngineMorpheme({ id: "student", korean: "학생", english: "student", category: "Person", tags: ["person", "person_counter", "school_related"], isEnabled: true, naturalnessTags: ["learner_friendly"], notes: "Feature demo person." }),
    new EngineMorpheme({ id: "teacher", korean: "선생님", english: "teacher", category: "Person", tags: ["person", "person_counter", "school_related", "respectful"], formalities: ["honorific"], isEnabled: true, naturalnessTags: ["common_spoken"], notes: "Feature demo person." }),
    new EngineMorpheme({ id: "friend", korean: "친구", english: "friend", category: "Person", tags: ["person", "person_counter", "casual"], formalities: ["casual"], isEnabled: true, naturalnessTags: ["natural_casual"], notes: "Feature demo person." }),
    new EngineMorpheme({ id: "school", korean: "학교", english: "school", category: "LocationDirection", tags: ["location", "school_related"], isEnabled: true, naturalnessTags: ["learner_friendly"], notes: "Feature demo location." }),
    new EngineMorpheme({ id: "park", korean: "공원", english: "park", category: "LocationDirection", tags: ["location", "outdoor"], isEnabled: true, naturalnessTags: ["common_spoken"], notes: "Feature demo location." }),
    new EngineMorpheme({ id: "there", korean: "거기", english: "there", category: "LocationDirection", tags: ["location", "conversation"], isEnabled: true, naturalnessTags: ["common_spoken"], notes: "Feature demo location." }),
    new EngineMorpheme({ id: "kind", korean: "친절하다", english: "kind", category: "DescriptiveState", tags: ["person_compatible", "personality"], isEnabled: true, naturalnessTags: ["common_spoken"], notes: "Feature demo descriptive state." }),
    new EngineMorpheme({ id: "busy", korean: "바쁘다", english: "busy", category: "DescriptiveState", tags: ["person_compatible", "schedule"], isEnabled: true, naturalnessTags: ["common_spoken"], notes: "Feature demo descriptive state." }),
    new EngineMorpheme({ id: "famous", korean: "유명하다", english: "famous", category: "DescriptiveState", tags: ["person_compatible", "place_compatible"], isEnabled: true, naturalnessTags: ["learner_friendly"], notes: "Feature demo descriptive state." }),
];

const featureDemoPatterns: EnginePattern[] = [
    ...defaultEngineStructure.getPatterns(),
    new EnginePattern(
        "cafeDrinkRequestFeature",
        "Request",
        "{countedNoun} {countedQuantity} {counterClassifier} 주세요",
        "Please give me {countedQuantity} {counterClassifier} of {countedNoun}",
        [
            new EngineSlot({ id: "countedNoun", category: "Drink", role: "CountedNoun", allowedTags: ["cafe_related", "drink_counter"], notes: "Cafe drink to order." }),
            new EngineSlot({ id: "countedQuantity", category: "Quantity", role: "CountedQuantity", allowedTags: ["counted_quantity"], notes: "Quantity for cafe order." }),
            new EngineSlot({ id: "counterClassifier", category: "Counter", role: "CounterClassifier", allowedTags: ["drink_counter"], linkedSlotId: "countedNoun", fallbackMorphemeId: "counter_generic", notes: "Drink counter." }),
        ],
        true,
        ["request", "counter", "spoken", "cafe_order"],
        "Feature demo cafe drink request.",
        ["common_spoken", "learner_friendly"]
    ),
    new EnginePattern(
        "cafePreferenceFeature",
        "Preference",
        "{discourseMarker}, {subject}{subjectParticle} {likedDrink} {degree} 좋아해요",
        "{discourseMarker}, {subject} {degree} like {likedDrink}",
        [
            new EngineSlot({ id: "subject", category: "Pronoun", role: "Subject", allowedTags: ["first_person"], notes: "First person pronoun, chosen by register." }),
            new EngineSlot({ id: "subjectParticle", category: "Particle", role: "ParticleMarker", allowedTags: ["topic_particle"], linkedSlotId: "subject", alterationDefinitionIds: ["topicParticle"], notes: "Topic particle agreeing with the pronoun." }),
            new EngineSlot({ id: "discourseMarker", category: "Interjection", role: "DiscourseMarker", isRequired: false, chanceToInclude: 0.75, allowedTags: ["discourse_marker"], notes: "Optional filler." }),
            new EngineSlot({ id: "likedDrink", category: "Drink", role: "Object", allowedTags: ["cafe_related"], notes: "Cafe drink preference." }),
            new EngineSlot({ id: "degree", category: "DegreeAdverb", role: "DegreeModifier", isRequired: false, chanceToInclude: 0.75, notes: "Optional degree modifier." }),
        ],
        true,
        ["preference", "spoken", "cafe_order", "discourse_marker"],
        "Feature demo cafe preference.",
        ["common_spoken", "natural_casual"]
    ),
    new EnginePattern(
        "personLocationFeature",
        "Location",
        "그 {description} {person}은 {location}에 있어요",
        "That {description} {person} is {location}",
        [
            new EngineSlot({ id: "description", category: "DescriptiveState", role: "AttributiveModifier", allowedTags: ["person_compatible"], alterationDefinitionIds: ["attributivePresent"], notes: "Person description." }),
            new EngineSlot({ id: "person", category: "Person", role: "Subject", notes: "Person being located." }),
            new EngineSlot({ id: "location", category: "LocationDirection", role: "Location", allowedTags: ["location"], notes: "Where the person is." }),
        ],
        true,
        ["description", "location", "daily_life"],
        "Feature demo person location.",
        ["common_spoken", "learner_friendly"]
    ),
    new EnginePattern(
        "schoolLocationFeature",
        "Location",
        "{person}은 {location}에 있어요",
        "{person} is {location}",
        [
            new EngineSlot({ id: "person", category: "Person", role: "Subject", allowedTags: ["school_related"], notes: "School-related person." }),
            new EngineSlot({ id: "location", category: "LocationDirection", role: "Location", allowedTags: ["school_related"], notes: "School-related location." }),
        ],
        true,
        ["location", "school_related", "daily_life"],
        "Feature demo school location.",
        ["learner_friendly"]
    ),
];

const featureDemoStructure = new EngineStructure(
    "featureDemoStructure",
    featureDemoMorphemes,
    featureDemoPatterns,
    true,
    "Richer structure for feature console demos.",
    defaultEngineStructure.getGenerationProfiles(),
    defaultEngineStructure.getNaturalnessTags(),
    defaultEngineStructure.getVariationControl(),
    defaultEngineStructure.getMorphemeTemplates(),
    defaultEngineStructure.getPatternTemplates(),
    defaultEngineStructure.getAlterationTemplates(),
    defaultEngineStructure.getConstructionTemplates()
);

function assert(condition: boolean, message: string): void {
    if (!condition) {
        throw new Error(message);
    }
}

function printHeader(title: string): void {
    console.log(`\n============${title}===============`);
}

function printSection(title: string): void {
    console.log(`\n////////////${title}/////////////`);
}

function printGeneratedOutput(label: string, output: ReturnType<EngineGenerator["generateFromPatternId"]>): void {
    assert(output !== null, `${label} should generate an output.`);

    if (output === null) {
        return;
    }

    console.log(`${label}`);
    console.log(`Korean: ${output.getKorean()}`);
    console.log(`English: ${output.getEnglish()}`);
    console.log(`Resolved: ${JSON.stringify(output.getResolvedSlotMorphemeIds())}`);
}

function hasSharedValue(firstValues: string[], secondValues: string[]): boolean {
    return firstValues.some((value) => secondValues.includes(value));
}

function findMorphemeById(structure: EngineStructure, morphemeId: string): EngineMorpheme {
    const morpheme = structure.getMorphemes().find((item) => item.getId() === morphemeId);

    if (morpheme === undefined) {
        throw new Error(`Expected morpheme ${morphemeId} to exist.`);
    }

    return morpheme;
}

function findPatternById(structure: EngineStructure, patternId: string): EnginePattern {
    const pattern = structure.getPatterns().find((item) => item.getId() === patternId);

    if (pattern === undefined) {
        throw new Error(`Expected pattern ${patternId} to exist.`);
    }

    return pattern;
}

function findProfileById(structure: EngineStructure, profileId: string): EngineGenerationProfile {
    const profile = structure.getGenerationProfiles().find((item) => item.getId() === profileId);

    if (profile === undefined) {
        throw new Error(`Expected register profile ${profileId} to exist.`);
    }

    return profile;
}


function createFocusedStructure(
    id: string,
    patterns: EnginePattern[],
    morphemes = featureDemoStructure.getMorphemes()
): EngineStructure {
    return new EngineStructure(
        id,
        morphemes,
        patterns,
        true,
        `Focused structure for ${id}.`,
        featureDemoStructure.getGenerationProfiles(),
        featureDemoStructure.getNaturalnessTags(),
        featureDemoStructure.getVariationControl(),
        featureDemoStructure.getMorphemeTemplates(),
        featureDemoStructure.getPatternTemplates(),
        featureDemoStructure.getAlterationTemplates(),
        featureDemoStructure.getConstructionTemplates()
    );
}

function runGenerationProfileDemo(): void {
    printSection("Generation Profiles");

    /* These assertions run against the engine's own filter functions. They used to run against
    three copies defined in this file, which meant the section printed "passed" while the shipped
    engine ignored profiles entirely. */
    const politeProfile = findProfileById(featureDemoStructure, "politeConversation");
    const casualProfile = findProfileById(featureDemoStructure, "casualConversation");

    const politeMorphemes = featureDemoStructure.getMorphemes().filter((morpheme) =>
        doesProfileAllowMorpheme(politeProfile, morpheme, "polite")
    );
    const casualMorphemes = featureDemoStructure.getMorphemes().filter((morpheme) =>
        doesProfileAllowMorpheme(casualProfile, morpheme, "casual")
    );

    const politeIds = politeMorphemes.map((morpheme) => morpheme.getId());
    const casualIds = casualMorphemes.map((morpheme) => morpheme.getId());

    console.log(`Polite profile admits ${politeIds.length} morphemes, casual admits ${casualIds.length}.`);

    assert(politeIds.includes("pronoun_jeo"), "A polite register should admit 저.");
    assert(!politeIds.includes("pronoun_na"), "A polite register should not admit 나.");
    assert(casualIds.includes("pronoun_na"), "A casual register should admit 나.");
    assert(!casualIds.includes("pronoun_jeo"), "A casual register should not admit 저.");

    /* A neutral morpheme suits every speech level, which is what keeps ordinary vocabulary out
    of the register filter's way. */
    assert(politeIds.includes("coffee") && casualIds.includes("coffee"), "커피 is register-neutral.");
    assert(!casualIds.includes("teacher"), "The casual profile blocks honorific morphemes.");

    const politePatterns = featureDemoStructure.getPatterns().filter((pattern) =>
        doesProfileAllowPattern(politeProfile, pattern)
    );

    assert(politePatterns.length > 0, "A profile should leave some patterns available.");
    assert(
        politePatterns.length < featureDemoStructure.getPatterns().length,
        "A profile with preferences should narrow the pattern pool."
    );

    console.log(`Polite profile admits ${politePatterns.length} of ${featureDemoStructure.getPatterns().length} patterns.`);
    console.log("Generation profile checks passed.");
}

function runSpeechLevelDemo(): void {
    printSection("Speech Level Rolling");

    /* The payoff of the merge. One profile permitting three speech levels, rolled per sentence,
    with the pronoun and the ending both reading that single roll — so 저는 can never land on a
    casual ending. */
    const drillPattern = new EnginePattern(
        "speechLevelDrillPattern",
        "BasicStatement",
        "{subject}{subjectParticle} 음악을 {action}",
        "{subject} {action} to music",
        [
            new EngineSlot({ id: "subject", category: "Pronoun", role: "Subject", allowedTags: ["first_person"], notes: "Pronoun chosen by the rolled register." }),
            new EngineSlot({ id: "subjectParticle", category: "Particle", role: "ParticleMarker", allowedTags: ["topic_particle"], linkedSlotId: "subject", alterationDefinitionIds: ["topicParticle"], notes: "Topic particle." }),
            new EngineSlot({
                id: "action",
                category: "Action",
                role: "PredicateAction",
                allowedTags: ["hearing_action"],
                /* One ending per speech level. Exactly one applies, chosen by the roll. */
                alterationDefinitionIds: ["presentSimpleAEO", "politePresent", "formalPresent"],
                notes: "Verb conjugated to whichever level was rolled.",
            }),
        ],
        true,
        ["speech_level"],
        "Speech level drill.",
        []
    );

    const drillStructure = createFocusedStructure("speechLevelDrill", [drillPattern]);
    const observed = new Set<string>();

    for (let generationIndex = 0; generationIndex < 300; generationIndex += 1) {
        const output = generator.generateFromPatternId(
            drillStructure,
            "speechLevelDrillPattern",
            undefined,
            {},
            "speechLevelDrill"
        );

        assert(output !== null, "The speech level drill should generate.");

        const korean = output!.getKorean();

        observed.add(korean);

        /* The agreement guarantee, stated as an assertion: the humble pronoun never appears with
        the plain ending, and the plain pronoun never appears with a deferential one. */
        if (korean.startsWith("저")) {
            assert(!korean.endsWith("들어"), `저 must not take the plain ending: ${korean}`);
        }

        if (korean.startsWith("나") || korean.startsWith("우리")) {
            assert(!korean.endsWith("듣습니다"), `나 must not take the deferential ending: ${korean}`);
            assert(!korean.endsWith("들어요"), `나 must not take the polite ending: ${korean}`);
        }
    }

    const sorted = [...observed].sort();

    console.log(`Across 300 generations: ${sorted.join(" | ")}`);

    assert(sorted.some((korean) => korean.endsWith("들어")), "The casual ending should appear.");
    assert(sorted.some((korean) => korean.endsWith("들어요")), "The polite ending should appear.");
    assert(sorted.some((korean) => korean.endsWith("듣습니다")), "The formal ending should appear.");
    console.log("Speech level checks passed.");
}


function runExplicitMorphemeDemo(): void {
    printSection("Explicit Slot Morphemes");

    const explicitDrinkIds = ["water", "tea"];

    /* water lacks cafe_related and both drinks carry drink_counter, so the tag rules on this
    slot would reject them. Naming the morphemes outright should win over both lists, while the
    slot's Drink category still keeps a Person out. */
    const explicitPattern = new EnginePattern(
        "explicitDrinkFeature",
        "Preference",
        "저는 {likedDrink} 좋아해요",
        "I like {likedDrink}",
        [
            new EngineSlot({
                id: "likedDrink",
                category: "Drink",
                role: "Object",
                allowedTags: ["cafe_related"],
                blockedTags: ["drink_counter"],
                allowedMorphemeIds: [...explicitDrinkIds, "teacher"],
                notes: "Drink named outright rather than described by tags.",
            }),
        ],
        true,
        ["preference"],
        "Feature demo for explicit slot morphemes.",
        []
    );

    const explicitStructure = createFocusedStructure("explicitDrinkDemo", [explicitPattern]);
    const selectedMorphemeIds = new Set<string>();

    for (let generationIndex = 0; generationIndex < 40; generationIndex += 1) {
        const output = generator.generateFromPatternId(explicitStructure, "explicitDrinkFeature");

        assert(output !== null, "Expected the explicit drink pattern to generate.");

        selectedMorphemeIds.add(output!.getResolvedSlotMorphemeIds()["likedDrink"]);
    }

    console.log(`Slot names: ${explicitDrinkIds.join(", ")}, teacher`);
    console.log("Allowed tag cafe_related would exclude water.");
    console.log("Blocked tag drink_counter would exclude water and tea.");
    console.log(`Selected across 40 generations: ${[...selectedMorphemeIds].sort().join(", ")}`);

    assert(selectedMorphemeIds.has("water"), "An explicit list should override allowed tags.");
    assert(selectedMorphemeIds.has("tea"), "An explicit list should override blocked tags.");
    assert(!selectedMorphemeIds.has("teacher"), "Category should still keep a Person out of a Drink slot.");
    assert(
        [...selectedMorphemeIds].every((morphemeId) => explicitDrinkIds.includes(morphemeId)),
        "Only morphemes named on the slot should be selected."
    );

    printGeneratedOutput(
        "Explicit morpheme generation",
        generator.generateFromPatternId(explicitStructure, "explicitDrinkFeature")
    );

    /* Same slot, but now the tag rule is left in place alongside a single named morpheme, so
    the pool should be every cafe_related drink plus water. */
    const mixedPattern = new EnginePattern(
        "mixedDrinkFeature",
        "Preference",
        "저는 {likedDrink} 좋아해요",
        "I like {likedDrink}",
        [
            new EngineSlot({
                id: "likedDrink",
                category: "Drink",
                role: "Object",
                allowedTags: ["cafe_related"],
                allowedMorphemeIds: ["water"],
                notes: "Every cafe drink, plus water by name.",
            }),
        ],
        true,
        ["preference"],
        "Feature demo for mixing tags with named morphemes.",
        []
    );

    const mixedStructure = createFocusedStructure("mixedDrinkDemo", [mixedPattern]);
    const mixedMorphemeIds = new Set<string>();

    for (let generationIndex = 0; generationIndex < 60; generationIndex += 1) {
        const output = generator.generateFromPatternId(mixedStructure, "mixedDrinkFeature");

        assert(output !== null, "Expected the mixed drink pattern to generate.");

        mixedMorphemeIds.add(output!.getResolvedSlotMorphemeIds()["likedDrink"]);
    }

    console.log(`\nMixed slot: allowed tag cafe_related plus the named morpheme water`);
    console.log(`Selected across 60 generations: ${[...mixedMorphemeIds].sort().join(", ")}`);

    assert(mixedMorphemeIds.has("water"), "A named morpheme should be allowed alongside tag rules.");
    assert(mixedMorphemeIds.has("coffee"), "Tag rules should keep working when a slot also names morphemes.");
    assert(
        [...mixedMorphemeIds].every((morphemeId) => {
            if (morphemeId === "water") {
                return true;
            }

            const morpheme = featureDemoStructure.getMorphemes().find((item) => item.getId() === morphemeId);

            return morpheme !== undefined && morpheme.getTags().includes("cafe_related");
        }),
        "Every selection should be the named morpheme or carry the allowed tag."
    );

    console.log("Explicit slot morpheme checks passed.");
}

function runDependentSlotDemo(): void {
    printSection("Dependent Slots");

    /* The counter agrees with the noun through its link, but the thing it cannot survive
    without is the quantity, which nothing previously tied it to. Dropping the quantity on its
    own roll used to leave 커피 잔 주세요 behind, reported as complete. */
    const dependentPattern = new EnginePattern(
        "dependentCounterFeature",
        "Request",
        "{countedNoun} {countedQuantity} {counterClassifier} 주세요",
        "Please give me {countedQuantity} {counterClassifier} of {countedNoun}",
        [
            new EngineSlot({ id: "countedNoun", category: "Drink", role: "CountedNoun", allowedTags: ["cafe_related", "drink_counter"], notes: "Cafe drink to order." }),
            new EngineSlot({ id: "countedQuantity", category: "Quantity", role: "CountedQuantity", isRequired: false, chanceToInclude: 0.5, allowedTags: ["counted_quantity"], notes: "Quantity that may be dropped." }),
            new EngineSlot({
                id: "counterClassifier",
                category: "Counter",
                role: "CounterClassifier",
                allowedTags: ["drink_counter"],
                linkedSlotId: "countedNoun",
                requiresSlotId: "countedQuantity",
                fallbackMorphemeId: "counter_generic",
                notes: "Counter that cannot stand without its quantity.",
            }),
        ],
        true,
        ["request", "counter", "spoken", "cafe_order"],
        "Feature demo for dependent slots.",
        []
    );

    const dependentStructure = createFocusedStructure("dependentSlotDemo", [dependentPattern]);

    let quantityDroppedCount = 0;
    let quantityKeptCount = 0;

    for (let generationIndex = 0; generationIndex < 200; generationIndex += 1) {
        const output = generator.generateFromPatternId(dependentStructure, "dependentCounterFeature");

        assert(output !== null, "Expected the dependent counter pattern to generate.");

        const resolvedIds = output!.getResolvedSlotMorphemeIds();
        const hasQuantity = resolvedIds["countedQuantity"] !== undefined;
        const hasCounter = resolvedIds["counterClassifier"] !== undefined;

        if (hasQuantity) {
            quantityKeptCount += 1;
        } else {
            quantityDroppedCount += 1;
        }

        assert(
            hasQuantity || !hasCounter,
            `A counter appeared without its quantity: ${output!.getKorean()}`
        );

        /* The counter is the slot marked required, so the old code would have reported the
        pattern incomplete here rather than simply leaving the phrase out. */
        assert(
            output!.getIsComplete(),
            `Dropping an optional quantity should not report the pattern incomplete: ${output!.getKorean()}`
        );
    }

    console.log(`Quantity kept in ${quantityKeptCount} of 200 generations, dropped in ${quantityDroppedCount}.`);

    assert(quantityKeptCount > 0, "Expected the optional quantity to survive at least once.");
    assert(quantityDroppedCount > 0, "Expected the optional quantity to drop at least once.");

    printGeneratedOutput(
        "Dependent slot generation",
        generator.generateFromPatternId(dependentStructure, "dependentCounterFeature")
    );

    /* Pinning the counter has to drag its quantity back in, or the practice UI would keep
    reproducing the exact phrase the dependency exists to prevent. */
    let lockedCounterMorphemeId: string | undefined;

    for (let generationIndex = 0; generationIndex < 50 && lockedCounterMorphemeId === undefined; generationIndex += 1) {
        const output = generator.generateFromPatternId(dependentStructure, "dependentCounterFeature");

        lockedCounterMorphemeId = output?.getResolvedSlotMorphemeIds()["counterClassifier"];
    }

    assert(lockedCounterMorphemeId !== undefined, "Expected the counter to resolve at least once before locking.");

    for (let generationIndex = 0; generationIndex < 50; generationIndex += 1) {
        const lockedOutput = generator.generateFromPatternId(
            dependentStructure,
            "dependentCounterFeature",
            undefined,
            { counterClassifier: lockedCounterMorphemeId as string }
        );

        assert(lockedOutput !== null, "Expected a locked dependent generation to produce an output.");

        const resolvedIds = lockedOutput!.getResolvedSlotMorphemeIds();

        assert(
            resolvedIds["counterClassifier"] === lockedCounterMorphemeId,
            "Locked counter should stay pinned."
        );
        assert(
            resolvedIds["countedQuantity"] !== undefined,
            `Locking the counter should force its quantity in: ${lockedOutput!.getKorean()}`
        );
        assert(
            resolvedIds["countedNoun"] !== undefined,
            `Locking the counter should force the noun it agrees with in: ${lockedOutput!.getKorean()}`
        );
    }

    console.log(`Locked counter ${lockedCounterMorphemeId} forced its quantity in across 50 generations.`);
    console.log("Dependent slot checks passed.");
}

function runLiteralSlotDemo(): void {
    printSection("Literal Slots");

    /* The English template needs glue the Korean one does not: an "of" between the counter and
    the noun, and a plural ending on the counter. Both belong to the quantity, so both are
    literal slots that require it and leave when it does. Previously "of" was stranded in the
    template and rendered "Please give me of coffee". */
    const literalPattern = new EnginePattern(
        "literalCounterFeature",
        "Request",
        "{countedNoun} {countedQuantity} {counterClassifier} 주세요",
        "Please give me {countedQuantity} {counterClassifier}{pluralS} {ofWord} {countedNoun}",
        [
            new EngineSlot({ id: "countedNoun", category: "Drink", role: "CountedNoun", allowedTags: ["cafe_related", "drink_counter"], notes: "Cafe drink to order." }),
            new EngineSlot({ id: "countedQuantity", category: "Quantity", role: "CountedQuantity", isRequired: false, chanceToInclude: 0.5, allowedTags: ["counted_quantity"], notes: "Quantity that may be dropped." }),
            new EngineSlot({
                id: "counterClassifier",
                category: "Counter",
                role: "CounterClassifier",
                allowedTags: ["drink_counter"],
                linkedSlotId: "countedNoun",
                requiresSlotId: "countedQuantity",
                fallbackMorphemeId: "counter_generic",
                notes: "Counter tied to the quantity.",
            }),
            new EngineSlot({
                id: "pluralS",
                kind: "literal",
                isRequired: false,
                requiresSlotId: "countedQuantity",
                literalEnglish: "s",
                notes: "English plural ending carried by the pattern.",
            }),
            new EngineSlot({
                id: "ofWord",
                kind: "literal",
                isRequired: false,
                requiresSlotId: "countedQuantity",
                literalEnglish: "of",
                notes: "English preposition with no Korean counterpart.",
            }),
        ],
        true,
        ["request", "counter", "spoken"],
        "Feature demo for literal slots.",
        []
    );

    const literalStructure = createFocusedStructure("literalSlotDemo", [literalPattern]);
    const droppedSamples = new Set<string>();
    const keptSamples = new Set<string>();

    for (let generationIndex = 0; generationIndex < 200; generationIndex += 1) {
        const output = generator.generateFromPatternId(literalStructure, "literalCounterFeature");

        assert(output !== null, "Expected the literal counter pattern to generate.");

        const english = output!.getEnglish();
        const korean = output!.getKorean();
        const hasQuantity = output!.getResolvedSlotMorphemeIds()["countedQuantity"] !== undefined;

        if (hasQuantity) {
            keptSamples.add(english);

            assert(english.includes(" of "), `Kept quantity should keep its preposition: ${english}`);
        } else {
            droppedSamples.add(english);

            /* The whole point: the glue is gone, not stranded. */
            assert(!english.includes(" of "), `Dropped quantity should take its preposition with it: ${english}`);
            assert(!english.includes("s "), `Dropped quantity should take its plural with it: ${english}`);
        }

        /* A literal writes into one template only, so an English-only fragment must never
        surface on the Korean side. */
        assert(!korean.includes("of"), `Literal English text should not reach the Korean: ${korean}`);
        assert(!korean.includes("s"), `Literal English text should not reach the Korean: ${korean}`);

        assert(output!.getIsComplete(), `A literal cannot fail, so it cannot make a pattern incomplete: ${english}`);
    }

    console.log(`Quantity kept: ${[...keptSamples].sort().slice(0, 3).join(" | ")}`);
    console.log(`Quantity dropped: ${[...droppedSamples].sort().slice(0, 3).join(" | ")}`);

    assert(keptSamples.size > 0, "Expected the quantity to survive at least once.");
    assert(droppedSamples.size > 0, "Expected the quantity to drop at least once.");

    printGeneratedOutput(
        "Literal slot generation",
        generator.generateFromPatternId(literalStructure, "literalCounterFeature")
    );

    console.log("Note: the plural tracks whether the quantity appears, not its value, so a");
    console.log("quantity of one would still read \"one cups\" until slot conditions land.");
    console.log("Literal slot checks passed.");
}

function runExclusionReasonDemo(): void {
    printSection("Exclusion Reasons");

    /* Driven through the orchestrator rather than the generator, because the reason lives on
    the resolved slot and never reaches the rendered sentence — which is the point of it. */
    const orchestrator = new EngineOrchestrator("reasonOrchestrator", "Exclusion reason demo.");

    const reasonMorphemes: EngineMorpheme[] = [
        new EngineMorpheme({ id: "reasonDrink", korean: "커피", english: "coffee", category: "Drink", tags: ["reason_drink"], isEnabled: true, notes: "The only fillable morpheme here." }),
    ];

    function buildReasonPattern(slots: EngineSlot[]): EnginePattern {
        return new EnginePattern(
            "exclusionReasons",
            "Preference",
            slots.map((slot) => `{${slot.getId()}}`).join(" "),
            slots.map((slot) => `{${slot.getId()}}`).join(" "),
            slots,
            true,
            [],
            "Exclusion reason demo.",
            []
        );
    }

    const presentSlot = new EngineSlot({ id: "present", category: "Drink", role: "Object", allowedTags: ["reason_drink"], notes: "Always resolves." });
    const droppedSlot = new EngineSlot({ id: "dropped", category: "Drink", role: "Object", isRequired: false, chanceToInclude: 0, allowedTags: ["reason_drink"], notes: "Never rolled in." });
    const dependentSlot = new EngineSlot({ id: "dependent", category: "Drink", role: "Object", allowedTags: ["reason_drink"], requiresSlotId: "dropped", notes: "Its companion never arrives." });
    const unfillableSlot = new EngineSlot({ id: "unfillable", category: "Drink", role: "Object", allowedTags: ["impossible_tag"], notes: "Nothing matches and no fallback is named." });

    const allReasons = orchestrator.resolvePattern(
        buildReasonPattern([presentSlot, droppedSlot, dependentSlot, unfillableSlot]),
        reasonMorphemes
    );

    for (const [slotId, expectedReason] of [
        ["present", null],
        ["dropped", "notSelected"],
        ["dependent", "dependencyUnmet"],
        ["unfillable", "noMorphemeFound"],
    ] as const) {
        const resolvedSlot = allReasons.resolvedSlots[slotId];

        assert(
            resolvedSlot.exclusionReason === expectedReason,
            `${slotId} should report ${expectedReason}, got ${resolvedSlot.exclusionReason}.`
        );

        console.log(`${slotId}: ${resolvedSlot.exclusionReason ?? "included"}`);
    }

    assert(allReasons.resolvedSlots["present"].isIncluded, "An included slot carries no reason.");
    assert(
        !allReasons.isComplete,
        "A required slot that found no morpheme should make the pattern incomplete."
    );

    /* The same pattern without the unfillable slot. A required slot is still excluded, but for
    a reason that is not a failure, so the pattern reports itself complete. */
    const dependencyOnly = orchestrator.resolvePattern(
        buildReasonPattern([presentSlot, droppedSlot, dependentSlot]),
        reasonMorphemes
    );

    assert(
        dependencyOnly.resolvedSlots["dependent"].exclusionReason === "dependencyUnmet",
        "The dependent slot should still be excluded."
    );
    assert(
        dependencyOnly.isComplete,
        "A required slot dropped with its companion is not an incomplete pattern."
    );

    console.log("A required slot dropped by dependency keeps the pattern complete.");
    console.log("Exclusion reason checks passed.");
}

function runSlotFieldsDemo(): void {
    printSection("Slot Fields");

    /* EngineSlot is built from the same field bag it serializes back to, so this covers the
    persistence contract as well as the constructor: whatever survives here survives Firestore. */
    const minimal = new EngineSlot({ id: "minimal" }).toFields();

    assert(minimal.kind === "morpheme", "kind should default to morpheme.");
    assert(minimal.isRequired, "isRequired should default to true.");
    assert(minimal.chanceToInclude === 1, "chanceToInclude should default to 1.");
    assert(minimal.linkedSlotId === null, "linkedSlotId should default to null.");
    assert(minimal.requiresSlotId === null, "requiresSlotId should default to null.");
    assert(minimal.differentFromSlotId === null, "differentFromSlotId should default to null.");
    assert(minimal.allowedTags.length === 0, "allowedTags should default to empty.");

    console.log("A slot given only an id picks up every default.");

    const fullFields = new EngineSlot({
        id: "full",
        category: "Counter",
        role: "CounterClassifier",
        isRequired: false,
        chanceToInclude: 0.4,
        allowedTags: ["drink_counter"],
        blockedTags: ["blocked"],
        allowedMorphemeIds: ["counter_cup"],
        linkedSlotId: "noun",
        requiresSlotId: "quantity",
        differentFromSlotId: "otherCounter",
        fallbackMorphemeId: "counter_generic",
        requiredNumberSystem: "native",
        minNumericValue: 1,
        maxNumericValue: 99,
        alterationDefinitionIds: ["politePresent"],
        notes: "Round trip.",
    }).toFields();

    assert(
        JSON.stringify(new EngineSlot(fullFields).toFields()) === JSON.stringify(fullFields),
        "A fully specified slot should survive a serialize and reload unchanged."
    );

    console.log("A fully specified slot round-trips unchanged.");

    const literal = new EngineSlot({ id: "s", kind: "literal", literalEnglish: "s" }).toFields();

    assert(
        literal.kind === "literal" && literal.literalEnglish === "s" && literal.literalKorean === "",
        "A literal should keep its text and leave the other side blank."
    );

    /* A document saved before requiresSlotId, kind, and the literal fields existed, holding the
    singular alteration id that shape used. */
    const legacy = new EngineSlot({
        id: "legacy",
        category: "Drink",
        role: "Object",
        isRequired: true,
        allowedTags: ["cafe_related"],
        blockedTags: [],
        chanceToInclude: 1,
        linkedSlotId: null,
        fallbackMorphemeId: null,
        notes: "Saved before the newer fields existed.",
        alterationDefinitionId: "politePresent",
    }).toFields();

    assert(legacy.kind === "morpheme", "A legacy slot should load as a morpheme slot.");
    assert(legacy.requiresSlotId === null, "A legacy slot should carry no dependency.");
    assert(
        legacy.literalKorean === "" && legacy.literalEnglish === "",
        "A legacy slot should carry no literal text."
    );
    assert(
        legacy.alterationDefinitionIds.length === 1 &&
        legacy.alterationDefinitionIds[0] === "politePresent",
        "A singular alteration id should migrate into the list."
    );

    const noneSentinel = new EngineSlot({
        id: "noneSentinel",
        alterationDefinitionId: "none",
    }).toFields();

    assert(
        noneSentinel.alterationDefinitionIds.length === 0,
        "The none sentinel an older config wrote should be dropped."
    );

    console.log("A config saved before these fields existed still loads, none sentinel included.");

    /* Form state hands back undefined for a field it has not filled, which must read as absent
    rather than as an instruction to blank the default. */
    const explicitUndefined = new EngineSlot({
        id: "explicitUndefined",
        chanceToInclude: undefined,
        linkedSlotId: undefined,
    }).toFields();

    assert(explicitUndefined.chanceToInclude === 1, "An explicit undefined should keep the default.");
    assert(explicitUndefined.linkedSlotId === null, "An explicit undefined should keep the default.");

    console.log("An explicit undefined leaves defaults intact.");
    console.log("Slot field checks passed.");
}

function runFallbackDemo(): void {
    printSection("Fallback Morphemes");

    /* book carries book_counter and no Counter morpheme does, so the linked pool is always
    empty here and the fallback is the only thing that can fill the slot. Before selection and
    the fallback were separated, a linked slot returned early and never reached its fallback. */
    const fallbackMorphemes: EngineMorpheme[] = [
        new EngineMorpheme({ id: "fallbackBook", korean: "책", english: "book", category: "Object", tags: ["book_counter"], isEnabled: true, notes: "Host noun." }),
        new EngineMorpheme({ id: "fallbackCup", korean: "잔", english: "cup", category: "Counter", tags: ["drink_counter"], isEnabled: true, notes: "Drink counter." }),
        new EngineMorpheme({ id: "fallbackGeneric", korean: "개", english: "unit", category: "Counter", tags: ["generic_counter"], isEnabled: true, notes: "Generic counter." }),
        new EngineMorpheme({ id: "fallbackPerson", korean: "사람", english: "person", category: "Person", isEnabled: true, notes: "Wrong category for a counter slot." }),
    ];

    function runFallbackCase(label: string, counterSlot: EngineSlot) {
        const pattern = new EnginePattern(
            "fallbackCase",
            "Request",
            "{noun} {counter} 주세요",
            "Please give me a {counter} of {noun}",
            [
                new EngineSlot({ id: "noun", category: "Object", role: "CountedNoun", notes: "Host noun." }),
                counterSlot,
            ],
            true,
            [],
            "Fallback case pattern.",
            []
        );

        const output = generator.generateFromPatternId(
            createFocusedStructure("fallbackDemo", [pattern], fallbackMorphemes),
            "fallbackCase"
        );

        assert(output !== null, `${label} should generate.`);

        const firedFallback = output!.getResolvedSlotMorphemeIds()["counter"] === "fallbackGeneric";

        console.log(`${label}: ${output!.getKorean()} (fallback fired: ${firedFallback})`);

        return { firedFallback, output: output! };
    }

    const linkedWithFallback = runFallbackCase(
        "Linked, nothing agrees",
        new EngineSlot({ id: "counter", category: "Counter", role: "CounterClassifier", linkedSlotId: "noun", fallbackMorphemeId: "fallbackGeneric", notes: "Linked with a fallback." })
    );

    assert(linkedWithFallback.firedFallback, "A linked slot must still reach its fallback.");
    assert(linkedWithFallback.output.getIsComplete(), "A filled fallback should complete the pattern.");

    const unlinkedWithFallback = runFallbackCase(
        "Unlinked, no tag match",
        new EngineSlot({ id: "counter", category: "Counter", role: "CounterClassifier", allowedTags: ["impossible_tag"], fallbackMorphemeId: "fallbackGeneric", notes: "Unlinked with a fallback." })
    );

    assert(unlinkedWithFallback.firedFallback, "An unlinked slot should still reach its fallback.");

    /* Naming a morpheme as the fallback is the same affirmative statement allowedMorphemeIds
    makes, so the slot's own tag rules do not apply to it. */
    const blockedTagFallback = runFallbackCase(
        "Linked, fallback carries a blocked tag",
        new EngineSlot({ id: "counter", category: "Counter", role: "CounterClassifier", blockedTags: ["generic_counter"], linkedSlotId: "noun", fallbackMorphemeId: "fallbackGeneric", notes: "Blocked-tag fallback." })
    );

    assert(blockedTagFallback.firedFallback, "Naming a fallback should override the slot's tag rules.");

    /* Structure is the half nothing overrides. */
    const wrongCategoryFallback = runFallbackCase(
        "Linked, fallback is the wrong category",
        new EngineSlot({ id: "counter", category: "Counter", role: "CounterClassifier", linkedSlotId: "noun", fallbackMorphemeId: "fallbackPerson", notes: "Wrong-category fallback." })
    );

    assert(!wrongCategoryFallback.firedFallback, "A fallback must still satisfy the slot's category.");
    assert(!wrongCategoryFallback.output.getIsComplete(), "An unusable fallback leaves a required slot incomplete.");

    const noFallback = runFallbackCase(
        "Linked, no fallback named",
        new EngineSlot({ id: "counter", category: "Counter", role: "CounterClassifier", linkedSlotId: "noun", notes: "No fallback." })
    );

    assert(!noFallback.firedFallback, "A slot with no fallback should stay empty.");
    assert(!noFallback.output.getIsComplete(), "A required slot with nothing to fill it is incomplete.");

    console.log("Fallback checks passed.");
}

function runLearnerNoteDemo(): void {
    printSection("Learner Notes");

    /* The case the feature exists for: one slot offering three predicates where the caveat is
    about which one was picked, not about the slot and not about the word in general. */
    const noteMorphemes: EngineMorpheme[] = [
        new EngineMorpheme({ id: "noteInterest", korean: "관심", english: "interest", category: "Object", tags: ["abstract"], isEnabled: true, notes: "Host noun." }),
        new EngineMorpheme({ id: "noteExist", korean: "있다", english: "to have", category: "DescriptiveState", tags: ["existence"], isEnabled: true, notes: "Existence predicate." }),
        new EngineMorpheme({ id: "noteMany", korean: "많다", english: "to have a lot of", category: "DescriptiveState", tags: ["existence"], isEnabled: true, notes: "Abundance predicate." }),
        new EngineMorpheme({
            id: "noteHonorific",
            korean: "께서",
            english: "",
            category: "Particle",
            tags: ["honorific_subject"],
            isEnabled: true,
            notes: "Honorific subject marker.",
            learnerNote: "께서 is the honorific subject marker; it replaces 이/가, never joins it.",
        }),
    ];

    function runNoteCase(label: string, allowedMorphemeId: string) {
        const pattern = new EnginePattern(
            "learnerNoteCase",
            "Statement",
            "{noun}{particle} {state}",
            "{noun} {state}",
            [
                new EngineSlot({ id: "noun", category: "Object", role: "Subject", notes: "Host noun." }),
                new EngineSlot({
                    id: "particle",
                    category: "Particle",
                    role: "Particle",
                    allowedMorphemeIds: ["noteHonorific"],
                    notes: "Carries a word-level note.",
                }),
                /* Named morphemes and no allowed tags, so the pool is exactly this one word and
                the case stays deterministic. Adding allowedTags here would readmit the other
                existence predicate and the assertions below would pass at random. */
                new EngineSlot({
                    id: "state",
                    category: "DescriptiveState",
                    role: "PredicateState",
                    allowedMorphemeIds: [allowedMorphemeId],
                    learnerNote: "This frame states how much of something someone has.",
                    learnerNotesByMorphemeId: {
                        noteExist: "있다 — can sound disingenuous depending on tone.",
                        noteMany: "많다 — reads as more enthusiastic than 있다.",
                        /* Never eligible here, so it must never reach an output. */
                        noteAbsent: "Should never appear.",
                    },
                    notes: "Carries slot and per-word notes.",
                }),
            ],
            true,
            [],
            "Learner note case pattern.",
            []
        );

        const output = generator.generateFromPatternId(
            createFocusedStructure("learnerNoteDemo", [pattern], noteMorphemes),
            "learnerNoteCase"
        );

        assert(output !== null, `${label} should generate.`);

        const notesBySlotId = Object.fromEntries(
            output!.getSlotDetails().map((detail) => [detail.slotId, detail.learnerNotes])
        );

        console.log(`${label}: ${output!.getKorean()}`);

        for (const [slotId, notes] of Object.entries(notesBySlotId)) {
            for (const note of notes) {
                console.log(`  ${slotId} -> ${note}`);
            }
        }

        return notesBySlotId;
    }

    const existCase = runNoteCase("있다 picked", "noteExist");

    assert(
        existCase.state[0] === "있다 — can sound disingenuous depending on tone.",
        "The per-word note for the resolved morpheme comes first."
    );
    assert(
        existCase.state[1] === "This frame states how much of something someone has.",
        "The slot's own note follows the per-word one."
    );
    assert(
        existCase.state.length === 2,
        "A slot must not emit notes written for morphemes it did not resolve to."
    );
    assert(
        existCase.particle.length === 1 &&
        existCase.particle[0].startsWith("께서"),
        "A word-level note fires wherever that word appears."
    );
    assert(
        existCase.noun.length === 0,
        "A slot with nothing written about it emits no notes."
    );

    const manyCase = runNoteCase("많다 picked", "noteMany");

    assert(
        manyCase.state[0] === "많다 — reads as more enthusiastic than 있다.",
        "Changing the resolved morpheme changes which per-word note fires."
    );

    /* The pool the slot editor lists, read from the same function generation uses. A named
    morpheme is admitted past the tag rules; a fallback is admitted on structure alone; neither
    can escape the slot's category. */
    const eligibilitySlot = new EngineSlot({
        id: "eligibility",
        category: "DescriptiveState",
        allowedMorphemeIds: ["noteExist"],
        allowedTags: ["existence"],
        blockedTags: ["existence"],
        fallbackMorphemeId: "noteMany",
    });

    const eligibleIds = getEligibleMorphemesForSlot(eligibilitySlot, noteMorphemes)
        .map((morpheme) => morpheme.getId());

    console.log(`Eligible pool: ${eligibleIds.join(", ")}`);

    assert(
        eligibleIds.includes("noteExist"),
        "A named morpheme is eligible despite carrying a blocked tag."
    );
    assert(
        eligibleIds.includes("noteMany"),
        "A fallback belongs in the pool even when the tag rules exclude it."
    );
    assert(
        !eligibleIds.includes("noteHonorific"),
        "Nothing escapes the slot's category."
    );

    console.log("Learner note checks passed.");
}

/* Mirrors buildLockedSlotMorphemeIds in the practice UI: a slot that resolved to no morpheme
last time contributes no lock, so it stays free rather than blocking generation. */
function buildLockedSlotMorphemeIds(
    lockedSlotIds: string[],
    resolvedSlotMorphemeIds: Record<string, string>
): Record<string, string> {
    return Object.fromEntries(
        lockedSlotIds
            .map((slotId) => [slotId, resolvedSlotMorphemeIds[slotId]] as const)
            .filter((entry): entry is readonly [string, string] => entry[1] !== undefined)
    );
}

function runLockedDependencyDemo(): void {
    printSection("Locks Across Dependencies");

    const lockPattern = new EnginePattern(
        "lockedCounterFeature",
        "Request",
        "{countedNoun} {countedQuantity} {counterClassifier} 주세요",
        "Please give me {countedQuantity} {counterClassifier}{pluralLiteral} {ofLiteral} {countedNoun}",
        [
            new EngineSlot({ id: "countedNoun", category: "Drink", role: "CountedNoun", allowedTags: ["cafe_related", "drink_counter"], notes: "Cafe drink to order." }),
            new EngineSlot({ id: "countedQuantity", category: "Quantity", role: "CountedQuantity", isRequired: false, chanceToInclude: 0.5, allowedTags: ["counted_quantity"], notes: "Quantity that may be dropped." }),
            new EngineSlot({
                id: "counterClassifier",
                category: "Counter",
                role: "CounterClassifier",
                allowedTags: ["drink_counter"],
                linkedSlotId: "countedNoun",
                requiresSlotId: "countedQuantity",
                fallbackMorphemeId: "counter_generic",
                notes: "Counter tied to noun and quantity.",
            }),
            new EngineSlot({
                id: "pluralLiteral",
                kind: "literal",
                isRequired: false,
                requiresSlotId: "countedQuantity",
                literalEnglish: "s",
                notes: "English plural ending.",
            }),
            new EngineSlot({
                id: "ofLiteral",
                kind: "literal",
                isRequired: false,
                requiresSlotId: "countedQuantity",
                literalEnglish: "of",
                notes: "English preposition.",
            }),
        ],
        true,
        ["request", "counter", "spoken"],
        "Feature demo for locking across dependencies.",
        []
    );

    const lockStructure = createFocusedStructure("lockedDependencyDemo", [lockPattern]);

    function generateWithLocks(lockedSlotIds: string[], seedIds: Record<string, string>) {
        const output = generator.generateFromPatternId(
            lockStructure,
            "lockedCounterFeature",
            undefined,
            buildLockedSlotMorphemeIds(lockedSlotIds, seedIds)
        );

        assert(output !== null, `Locking ${lockedSlotIds.join(", ")} should still generate.`);

        return output!;
    }

    /* Seed from a generation that actually produced a counter, which is what the practice UI
    would have on screen before the box is ticked. */
    let seedIds: Record<string, string> = {};

    for (let index = 0; index < 50 && seedIds["counterClassifier"] === undefined; index += 1) {
        seedIds = generator
            .generateFromPatternId(lockStructure, "lockedCounterFeature")!
            .getResolvedSlotMorphemeIds();
    }

    assert(seedIds["counterClassifier"] !== undefined, "Expected a seed generation holding a counter.");

    const scenarios: Array<{ label: string; lockedSlotIds: string[] }> = [
        { label: "counter only", lockedSlotIds: ["counterClassifier"] },
        { label: "quantity only", lockedSlotIds: ["countedQuantity"] },
        { label: "plural literal only", lockedSlotIds: ["pluralLiteral"] },
        { label: "counter and one literal", lockedSlotIds: ["counterClassifier", "ofLiteral"] },
    ];

    for (const scenario of scenarios) {
        const quantityPresence = new Set<boolean>();

        for (let index = 0; index < 100; index += 1) {
            const output = generateWithLocks(scenario.lockedSlotIds, seedIds);
            const english = output.getEnglish();
            const resolvedIds = output.getResolvedSlotMorphemeIds();
            const hasQuantity = resolvedIds["countedQuantity"] !== undefined;

            quantityPresence.add(hasQuantity);

            assert(output.getKorean() !== "", `Locking ${scenario.label} should not empty the Korean.`);
            assert(output.getIsComplete(), `Locking ${scenario.label} should stay complete: ${english}`);

            /* The counter and both literals belong to the quantity, so none of them may
            outlive it no matter which of them the lock pinned. */
            if (!hasQuantity) {
                assert(resolvedIds["counterClassifier"] === undefined, `Counter outlived its quantity under ${scenario.label}: ${english}`);
                assert(!english.includes(" of "), `Preposition outlived its quantity under ${scenario.label}: ${english}`);
                assert(!english.includes("s "), `Plural outlived its quantity under ${scenario.label}: ${english}`);
            } else {
                assert(resolvedIds["counterClassifier"] !== undefined, `Quantity kept but counter dropped under ${scenario.label}: ${english}`);
            }
        }

        const varied = quantityPresence.size > 1;

        console.log(`Locked ${scenario.label}: quantity ${varied ? "still varied" : quantityPresence.has(true) ? "always present" : "always absent"}`);
    }

    console.log("Locked dependency checks passed.");
}

function runExclusiveSlotDemo(): void {
    printSection("Excluded By Slot");

    /* The either/or shape: an optional quantity phrase, and a softener that is required but
    stands down whenever the quantity turned up. Exactly one appears every time — 물 두 잔 주세요
    or 물 좀 주세요, never both and never neither. */
    const exclusivePattern = new EnginePattern(
        "exclusiveRequest",
        "Request",
        "{drink} {quantity} {counter} {softener} 주세요",
        "Please give me {quantity} {counter} {softener} {drink}",
        [
            new EngineSlot({ id: "drink", category: "Drink", role: "Object", allowedTags: ["cafe_related", "drink_counter"], notes: "The drink." }),
            new EngineSlot({ id: "quantity", category: "Quantity", role: "CountedQuantity", isRequired: false, chanceToInclude: 0.5, allowedTags: ["counted_quantity"], notes: "May or may not appear." }),
            new EngineSlot({
                id: "counter",
                category: "Counter",
                role: "CounterClassifier",
                allowedTags: ["drink_counter"],
                linkedSlotId: "drink",
                requiresSlotId: "quantity",
                fallbackMorphemeId: "counter_generic",
                notes: "Leaves with its quantity.",
            }),
            new EngineSlot({
                id: "softener",
                kind: "literal",
                literalKorean: "좀",
                literalEnglish: "a bit of",
                excludedBySlotId: "quantity",
                notes: "Stands down whenever a quantity is present.",
            }),
        ],
        true,
        [],
        "Either a counted phrase or a softener.",
        []
    );

    const exclusiveStructure = createFocusedStructure("exclusiveDemo", [exclusivePattern]);
    const withQuantity = new Set<string>();
    const withSoftener = new Set<string>();

    for (let generationIndex = 0; generationIndex < 300; generationIndex += 1) {
        const output = generator.generateFromPatternId(exclusiveStructure, "exclusiveRequest");

        assert(output !== null, "The exclusive pattern should generate.");

        const korean = output!.getKorean();
        const hasQuantity = output!.getResolvedSlotMorphemeIds()["quantity"] !== undefined;
        const hasSoftener = korean.includes("좀");

        assert(hasQuantity !== hasSoftener, `Exactly one of the two should appear: ${korean}`);
        assert(output!.getIsComplete(), `Standing down is not a failure: ${korean}`);

        if (hasQuantity) {
            withQuantity.add(korean);
        } else {
            withSoftener.add(korean);
        }
    }

    console.log(`With a quantity: ${[...withQuantity].sort()[0]}`);
    console.log(`With a softener: ${[...withSoftener].sort()[0]}`);

    assert(withQuantity.size > 0, "The quantity branch should occur.");
    assert(withSoftener.size > 0, "The softener branch should occur.");

    /* The reason is distinguishable from a missing dependency, which is the point of giving it
    its own name: one is "my companion left", the other is "my rival won". */
    const orchestrator = new EngineOrchestrator("exclusiveOrchestrator", "Reason check.");
    let sawExcludedBySlot = false;

    for (let generationIndex = 0; generationIndex < 60 && !sawExcludedBySlot; generationIndex += 1) {
        const resolved = orchestrator.resolvePattern(
            exclusivePattern,
            exclusiveStructure.getMorphemes()
        );

        if (resolved.resolvedSlots["softener"].exclusionReason === "excludedBySlot") {
            sawExcludedBySlot = true;
        }
    }

    assert(sawExcludedBySlot, "A stood-down slot should report excludedBySlot.");
    console.log("Excluded-by-slot checks passed.");
}

function runDifferentFromSlotDemo(): void {
    printSection("Different From Slot");

    /* Two slots drawing on one pool, the second barred from repeating the first - the shape every
    two-clause pattern needs so 운동하고 운동해요 cannot happen without splitting the verbs by hand. */
    const pairPattern = new EnginePattern(
        "differentFromPair",
        "BasicStatement",
        "{first}하고 {second}",
        "{first} and {second}",
        [
            new EngineSlot({ id: "first", category: "Drink", role: "Object", allowedTags: ["cafe_related"], notes: "First pick." }),
            new EngineSlot({ id: "second", category: "Drink", role: "Object", allowedTags: ["cafe_related"], differentFromSlotId: "first", notes: "Never the same as first." }),
        ],
        true,
        [],
        "Two distinct picks from one pool.",
        []
    );

    const pairStructure = createFocusedStructure("differentFromDemo", [pairPattern]);
    const pairsSeen = new Set<string>();

    for (let generationIndex = 0; generationIndex < 300; generationIndex += 1) {
        const output = generator.generateFromPatternId(pairStructure, "differentFromPair");

        assert(output !== null, "The pair pattern should generate.");

        const ids = output!.getResolvedSlotMorphemeIds();

        assert(ids["first"] !== ids["second"], `The two slots repeated each other: ${output!.getKorean()}`);
        assert(output!.getIsComplete(), `A distinct pair should be complete: ${output!.getKorean()}`);
        pairsSeen.add(`${ids["first"]}+${ids["second"]}`);
    }

    assert(pairsSeen.size > 2, "Both slots should still vary across the shared pool.");
    console.log(`Drew ${pairsSeen.size} distinct ordered pairs, never a repeat.`);

    /* A lock on the second slot reserves its word, so the first steers around it even though
    differentFromSlotId only points backwards. */
    const lockedSecond = findMorphemeById(pairStructure, "tea").getId();

    for (let generationIndex = 0; generationIndex < 100; generationIndex += 1) {
        const output = generator.generateFromPatternId(
            pairStructure,
            "differentFromPair",
            undefined,
            { second: lockedSecond }
        );

        const ids = output!.getResolvedSlotMorphemeIds();

        assert(ids["second"] === lockedSecond, "The lock should hold.");
        assert(ids["first"] !== lockedSecond, `The first slot matched a locked second: ${output!.getKorean()}`);
    }

    console.log("A locked second slot keeps the first slot off its word.");

    /* The fallback gets no exemption: when the only word left is the one to avoid, the slot
    fails rather than repeating it. */
    const exhaustedPattern = new EnginePattern(
        "differentFromExhausted",
        "BasicStatement",
        "{first}하고 {second}",
        "{first} and {second}",
        [
            new EngineSlot({ id: "first", category: "Drink", role: "Object", allowedMorphemeIds: ["tea"], notes: "Always tea." }),
            new EngineSlot({ id: "second", category: "Drink", role: "Object", allowedMorphemeIds: ["tea"], fallbackMorphemeId: "tea", differentFromSlotId: "first", notes: "Only tea is left, and tea is taken." }),
        ],
        true,
        [],
        "A pool with nothing left once the partner is excluded.",
        []
    );

    const exhausted = new EngineOrchestrator("differentFromOrchestrator", "Exhaustion check.")
        .resolvePattern(exhaustedPattern, pairStructure.getMorphemes());

    assert(
        exhausted.resolvedSlots["second"].exclusionReason === "noMorphemeFound",
        "A fallback equal to the partner should be refused."
    );
    assert(!exhausted.isComplete, "An exhausted required slot should mark the pattern incomplete.");

    console.log("A fallback that would repeat the partner is refused.");
    console.log("Different-from-slot checks passed.");
}

function runVariantAxisDemo(): void {
    printSection("Variant Axes");

    /* 고 싶다 baked into the pattern, with speech level and tense rolled inside it. The
    construction carries no variants so it always applies; the endings each claim both axes and
    exactly one survives. English varies on tense only, because English does not mark politeness. */
    const remove = { target: "currentSlot", type: "removeEnding", value: "다" } as const;
    const pastMarker = { target: "currentSlot", type: "append", value: "었" } as const;

    function ending(id: string, speechLevel: string, tense: string, suffix: string) {
        return {
            id,
            label: id,
            korean: id,
            kind: "ending" as const,
            canChangeHostWord: true,
            variants: { speechLevel, tense },
            notes: `${speechLevel} ${tense}`,
            rules: [{
                id: "default",
                priority: 100,
                conditions: [{ target: "currentSlot" as const, type: "categoryIs" as const, values: ["Action"] }],
                operations: tense === "past"
                    ? [remove, pastMarker, { target: "currentSlot" as const, type: "append" as const, value: suffix }]
                    : [remove, { target: "currentSlot" as const, type: "append" as const, value: suffix }],
                notes: "",
            }],
        };
    }

    const variantDefinitions = [
        {
            id: "wantToConstruction",
            label: "Want To",
            korean: "고 싶다",
            kind: "conjugation" as const,
            canChangeHostWord: true,
            notes: "Baked into the pattern, so it claims no axis and always applies.",
            rules: [{
                id: "default",
                priority: 100,
                conditions: [{ target: "currentSlot" as const, type: "categoryIs" as const, values: ["Action"] }],
                operations: [remove, { target: "currentSlot" as const, type: "append" as const, value: "고 싶다" }],
                notes: "",
            }],
        },
        ending("variantCasualPresent", "casual", "present", "어"),
        ending("variantPolitePresent", "polite", "present", "어요"),
        ending("variantFormalPresent", "formal", "present", "습니다"),
        ending("variantCasualPast", "casual", "past", "어"),
        ending("variantPolitePast", "polite", "past", "어요"),
        ending("variantFormalPast", "formal", "past", "습니다"),
    ];

    const variantPattern = new EnginePattern(
        "wantToDrill",
        "Preference",
        "{subject}는 음악을 {action}",
        "{subject} want to hear music",
        [
            new EngineSlot({ id: "subject", category: "Pronoun", role: "Subject", allowedTags: ["first_person"], notes: "" }),
            new EngineSlot({
                id: "action",
                category: "Action",
                role: "PredicateAction",
                allowedTags: ["hearing_action"],
                alterationDefinitionIds: [
                    "wantToConstruction",
                    "variantCasualPresent", "variantPolitePresent", "variantFormalPresent",
                    "variantCasualPast", "variantPolitePast", "variantFormalPast",
                ],
                notes: "",
            }),
        ],
        true,
        [],
        "Variant axis demo.",
        [],
        { "tense:past": "{subject} wanted to hear music" }
    );

    const drillProfile = new EngineGenerationProfile({
        id: "variantDrill",
        kind: "register",
        variants: { speechLevel: ["casual", "polite", "formal"], tense: ["present", "past"] },
    });

    const variantStructure = new EngineStructure(
        "variantDemo",
        featureDemoStructure.getMorphemes(),
        [variantPattern],
        true,
        "Variant axis demo.",
        [drillProfile]
    );

    const seen = new Map<string, string>();

    for (let generationIndex = 0; generationIndex < 400; generationIndex += 1) {
        const output = generator.generateFromPatternId(
            variantStructure, "wantToDrill", variantDefinitions, {}, "variantDrill"
        );

        assert(output !== null, "The variant drill should generate.");
        seen.set(output!.getKorean(), output!.getEnglish());
    }

    for (const [korean, english] of [...seen].sort()) {
        console.log(`  ${korean}  —  ${english}`);
    }

    /* Exactly one ending, never two stacked. */
    for (const korean of seen.keys()) {
        assert(!korean.includes("어욥"), `Two endings stacked: ${korean}`);
        assert(!korean.includes("요습"), `Two endings stacked: ${korean}`);
    }

    /* One roll drives the pronoun and the ending, so they cannot disagree. */
    for (const korean of seen.keys()) {
        if (korean.startsWith("저")) {
            assert(!korean.endsWith("싶어") && !korean.endsWith("싶었어"), `저 with a plain ending: ${korean}`);
        }

        if (korean.startsWith("나") || korean.startsWith("우리")) {
            assert(!korean.endsWith("니다") && !korean.endsWith("어요"), `나 with a deferential ending: ${korean}`);
        }
    }

    /* A profile that varies tense while saying nothing about speech level must still find its
    endings. Testing every group a definition claims would match none of them and leave the verb
    unconjugated, which is the trap this covers. */
    const tenseOnlyProfile = new EngineGenerationProfile({
        id: "tenseOnlyDrill",
        kind: "custom",
        variants: { tense: ["present", "past"] },
    });

    const tenseOnlyStructure = new EngineStructure(
        "tenseOnlyDemo",
        featureDemoStructure.getMorphemes(),
        [variantPattern],
        true,
        "Tense rolled, speech level left alone.",
        [tenseOnlyProfile]
    );

    const tenseOnlyForms = new Set<string>();

    for (let generationIndex = 0; generationIndex < 200; generationIndex += 1) {
        const output = generator.generateFromPatternId(
            tenseOnlyStructure, "wantToDrill", variantDefinitions, {}, "tenseOnlyDrill"
        );

        assert(output !== null, "The tense-only drill should generate.");
        tenseOnlyForms.add(output!.getKorean());
    }

    for (const korean of tenseOnlyForms) {
        /* An unconjugated dictionary form means nothing matched. */
        assert(!korean.endsWith("싶다"), `No ending applied: ${korean}`);
        assert(!korean.includes("어욥"), `Two endings stacked: ${korean}`);
    }

    assert(
        [...tenseOnlyForms].some((korean) => korean.includes("었")),
        "Rolling tense alone should still reach the past endings."
    );

    console.log(`Tense-only profile produced ${tenseOnlyForms.size} forms, all conjugated.`);

    /* English follows tense and ignores speech level — the point of keying the template map on
    one axis rather than the pair. The rendered strings still differ by subject, since 저희 is "we"
    and 저 is "I", so the assertion is on the template's verb phrase rather than the whole line. */
    const presentForms = [...seen].filter(([korean]) => !korean.includes("었"));
    const pastForms = [...seen].filter(([korean]) => korean.includes("었"));

    assert(
        presentForms.every(([, english]) => english.includes("want to hear")),
        "Every present form should use the base English template."
    );
    assert(
        pastForms.every(([, english]) => english.includes("wanted to hear")),
        "Every past form should use the tense:past English template."
    );

    /* Three speech levels x two tenses x two pronouns admitted per level. */
    assert(presentForms.length === 6, `Expected 6 present forms, saw ${presentForms.length}.`);
    assert(pastForms.length === 6, `Expected 6 past forms, saw ${pastForms.length}.`);

    console.log("Variant axis checks passed.");
}

function runVariationDemo(): void {
    printSection("Variation Test");

    const variationControl = featureDemoStructure.getVariationControl();
    const hideModes: EngineHideMode[] = ["off", "hideKorean", "hideEnglish", "hideRandom"];

    for (const hideMode of hideModes) {
        variationControl.setHideMode(hideMode);

        assert(
            featureDemoStructure.getVariationControl().getHideMode() === hideMode,
            `Variation control should hold hide mode ${hideMode}.`
        );

        console.log(`hideMode -> ${featureDemoStructure.getVariationControl().getHideMode()}`);
    }

    variationControl.setHideMode("off");

    const lockedSlotId = "likedDrink";
    const firstOutput = generator.generateFromPatternId(featureDemoStructure, "cafePreferenceFeature");

    assert(firstOutput !== null, "Expected cafePreferenceFeature to generate an output.");

    const lockedMorphemeId = firstOutput!.getResolvedSlotMorphemeIds()[lockedSlotId];

    assert(lockedMorphemeId !== undefined, `Expected ${lockedSlotId} to resolve on the first generation.`);

    variationControl.setLockedSlotIds([lockedSlotId]);

    const lockedSlotMorphemeIds = Object.fromEntries(
        variationControl.getLockedSlotIds().map((slotId) => [slotId, lockedMorphemeId])
    );

    console.log(`\nLocked slot: ${lockedSlotId} -> ${lockedMorphemeId}`);
    printGeneratedOutput("Unlocked generation", firstOutput);

    const otherSlotValues = new Set<string>();

    for (let generationIndex = 1; generationIndex <= 6; generationIndex += 1) {
        const lockedOutput = generator.generateFromPatternId(
            featureDemoStructure,
            "cafePreferenceFeature",
            undefined,
            lockedSlotMorphemeIds
        );

        assert(lockedOutput !== null, "Expected a locked generation to produce an output.");

        const resolvedIds = lockedOutput!.getResolvedSlotMorphemeIds();

        assert(
            resolvedIds[lockedSlotId] === lockedMorphemeId,
            `Locked slot ${lockedSlotId} should stay on ${lockedMorphemeId}.`
        );

        for (const [slotId, morphemeId] of Object.entries(resolvedIds)) {
            if (slotId !== lockedSlotId) {
                otherSlotValues.add(`${slotId}:${morphemeId}`);
            }
        }

        printGeneratedOutput(`Locked generation ${generationIndex}`, lockedOutput);
    }

    console.log(`Unlocked slots still varied across ${otherSlotValues.size} distinct values.`);
    console.log("Variation control checks passed.");
}

/* The orchestrator builds its alteration pass from a factory, so another pass (an English one,
later) can be put in without the orchestrator changing. The generation's random source is passed
down, not stored, so a seeded call is repeatable and leaves no trace on the generator. */
function runAlterationPassDemo(): void {
    printSection("Alteration Pass Seam");

    const definitions = [...defaultEngineAlterationDefinitions];
    const seed = (label: string) => createSeededRandom(`alterationPass:${label}`);
    const plain = new EngineGenerator("plainPass", "");
    const receivedDefinitions: unknown[] = [];
    const recordingGenerator = new EngineGenerator(
        "recordingPass",
        "",
        new EngineOrchestrator("recordingOrchestrator", "", (alterationDefinitions) => {
            receivedDefinitions.push(alterationDefinitions);

            return new EngineAlteration("recorded", "", alterationDefinitions);
        })
    );

    for (let index = 0; index < 20; index += 1) {
        const expected = plain.generateFromStructure(defaultEngineStructure, definitions, undefined, { random: seed(`same:${index}`) });
        const actual = recordingGenerator.generateFromStructure(defaultEngineStructure, definitions, undefined, { random: seed(`same:${index}`) });

        assert(actual?.getKorean() === expected?.getKorean(), "A pass that delegates to EngineAlteration should change nothing.");
        assert(actual?.getEnglish() === expected?.getEnglish(), "A delegating pass should leave the English alone too.");
    }

    assert(receivedDefinitions.length === 20, "The factory should build one pass per generation.");
    assert(receivedDefinitions.every((received) => received === definitions), "The factory should receive the call's own rules.");

    /* A pass that replaces every included slot's Korean shows the orchestrator really uses it. */
    const replacing = new EngineGenerator("replacingPass", "", new EngineOrchestrator("replacingOrchestrator", "", () => ({
        alterResolvedSlots: (slots) => Object.fromEntries(Object.entries(slots).map(([id, slot]) =>
            [id, slot.isIncluded ? { ...slot, korean: "□" } : slot]
        )),
    })));
    const replaced = replacing.generateFromStructure(defaultEngineStructure, definitions, undefined, { random: seed("replace") });

    assert(replaced?.getKorean().includes("□") === true, "An injected pass should shape the sentence.");
    console.log(`Injected pass output: ${replaced?.getKorean()}`);

    const first = plain.generateFromStructure(defaultEngineStructure, definitions, undefined, { random: seed("repeat") });

    plain.generateFromStructure(defaultEngineStructure, definitions);
    const second = plain.generateFromStructure(defaultEngineStructure, definitions, undefined, { random: seed("repeat") });

    assert(first?.getKorean() === second?.getKorean() && first?.getPatternId() === second?.getPatternId(),
        "The same seed should give the same sentence, whatever ran in between.");

    const pinned = plain.generateFromStructure(defaultEngineStructure, definitions, undefined, { pinnedVariants: { tense: "past" }, random: seed("pinned") });

    assert(pinned?.getActiveVariants().tense === "past", "generateFromStructure should honour pinned variants.");
    console.log("Alteration pass seam checks passed.");
}

printHeader("FEATURES TEST");
runSlotFieldsDemo();
runExclusionReasonDemo();
runGenerationProfileDemo();
runSpeechLevelDemo();
runExplicitMorphemeDemo();
runDependentSlotDemo();
runLiteralSlotDemo();
runFallbackDemo();
runLearnerNoteDemo();
runLockedDependencyDemo();
runExclusiveSlotDemo();
runDifferentFromSlotDemo();
runVariantAxisDemo();
runVariationDemo();
runAlterationPassDemo();
console.log("\nAll feature control tests passed.");
