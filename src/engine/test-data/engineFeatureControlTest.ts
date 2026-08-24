import { EngineGenerator } from "../cycle/engine-generator/EngineGenerator";
import { EngineStructure } from "../structure/EngineStructure";
import { EngineMorpheme } from "../structure/engine-morpheme/EngineMorpheme";
import { EnginePattern } from "../structure/engine-pattern/EnginePattern";
import { EngineRegisterProfile } from "../structure/engine-register-profile/EngineRegisterProfile";
import { EngineSemanticFrame } from "../structure/engine-semantic-frame/EngineSemanticFrame";
import { EngineSlot } from "../structure/engine-slot/EngineSlot";
import { EngineVariationControl, type EngineHideMode } from "../structure/engine-variation-control/EngineVariationControl";
import { engineStructureTestData } from "./EngineStructureTestData";

const generator = new EngineGenerator(
    "featureTestGenerator",
    "Generator for feature-control demos."
);

const featureDemoMorphemes: EngineMorpheme[] = [
    ...engineStructureTestData.getMorphemes(),
    new EngineMorpheme("tea", "차", "tea", "Drink", ["drink", "cafe_related", "drink_counter"], true, false, "neutral", "Feature demo cafe drink.", ["common_spoken", "learner_friendly"]),
    new EngineMorpheme("juice", "주스", "juice", "Drink", ["drink", "cafe_related", "drink_counter"], true, false, "neutral", "Feature demo cafe drink.", ["common_spoken", "learner_friendly"]),
    new EngineMorpheme("latte", "라떼", "latte", "Drink", ["drink", "cafe_related", "drink_counter", "casual"], true, false, "neutral", "Feature demo cafe drink.", ["natural_casual"]),
    new EngineMorpheme("student", "학생", "student", "Person", ["person", "person_counter", "school_related"], true, true, "neutral", "Feature demo person.", ["learner_friendly"]),
    new EngineMorpheme("teacher", "선생님", "teacher", "Person", ["person", "person_counter", "school_related", "respectful"], true, true, "honorific", "Feature demo person.", ["common_spoken"]),
    new EngineMorpheme("friend", "친구", "friend", "Person", ["person", "person_counter", "casual"], true, false, "casual", "Feature demo person.", ["natural_casual"]),
    new EngineMorpheme("school", "학교", "school", "LocationDirection", ["location", "school_related"], true, false, "neutral", "Feature demo location.", ["learner_friendly"]),
    new EngineMorpheme("park", "공원", "park", "LocationDirection", ["location", "outdoor"], true, true, "neutral", "Feature demo location.", ["common_spoken"]),
    new EngineMorpheme("there", "거기", "there", "LocationDirection", ["location", "conversation"], true, false, "neutral", "Feature demo location.", ["common_spoken"]),
    new EngineMorpheme("kind", "친절하다", "kind", "DescriptiveState", ["person_compatible", "personality"], true, false, "neutral", "Feature demo descriptive state.", ["common_spoken"]),
    new EngineMorpheme("busy", "바쁘다", "busy", "DescriptiveState", ["person_compatible", "schedule"], true, false, "neutral", "Feature demo descriptive state.", ["common_spoken"]),
    new EngineMorpheme("famous", "유명하다", "famous", "DescriptiveState", ["person_compatible", "place_compatible"], true, false, "neutral", "Feature demo descriptive state.", ["learner_friendly"]),
];

const featureDemoPatterns: EnginePattern[] = [
    ...engineStructureTestData.getPatterns(),
    new EnginePattern(
        "cafeDrinkRequestFeature",
        "Request",
        "{countedNoun} {countedQuantity} {counterClassifier} 주세요",
        "Please give me {countedQuantity} {counterClassifier} of {countedNoun}",
        [
            new EngineSlot("countedNoun", "Drink", "CountedNoun", true, ["cafe_related", "drink_counter"], [], 1, null, null, "Cafe drink to order."),
            new EngineSlot("countedQuantity", "Quantity", "CountedQuantity", true, ["counted_quantity"], [], 1, null, null, "Quantity for cafe order."),
            new EngineSlot("counterClassifier", "Counter", "CounterClassifier", true, ["drink_counter"], [], 1, "countedNoun", "counter_generic", "Drink counter."),
        ],
        true,
        ["request", "counter", "spoken", "cafe_order"],
        "Feature demo cafe drink request.",
        ["common_spoken", "learner_friendly"]
    ),
    new EnginePattern(
        "cafePreferenceFeature",
        "Preference",
        "{discourseMarker}, 저는 {likedDrink} {degree} 좋아해요",
        "{discourseMarker}, I {degree} like {likedDrink}",
        [
            new EngineSlot("discourseMarker", "Interjection", "DiscourseMarker", false, ["discourse_marker"], [], 0.75, null, null, "Optional filler."),
            new EngineSlot("likedDrink", "Drink", "Object", true, ["cafe_related"], [], 1, null, null, "Cafe drink preference."),
            new EngineSlot("degree", "DegreeAdverb", "DegreeModifier", false, [], [], 0.75, null, null, "Optional degree modifier."),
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
            new EngineSlot("description", "DescriptiveState", "AttributiveModifier", true, ["person_compatible"], [], 1, null, null, "Person description.", "attributivePresent"),
            new EngineSlot("person", "Person", "Subject", true, [], [], 1, null, null, "Person being located."),
            new EngineSlot("location", "LocationDirection", "Location", true, ["location"], [], 1, null, null, "Where the person is."),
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
            new EngineSlot("person", "Person", "Subject", true, ["school_related"], [], 1, null, null, "School-related person."),
            new EngineSlot("location", "LocationDirection", "Location", true, ["school_related"], [], 1, null, null, "School-related location."),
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
    engineStructureTestData.getSemanticFrames(),
    engineStructureTestData.getRegisterProfiles(),
    engineStructureTestData.getNaturalnessTags(),
    engineStructureTestData.getVariationControl(),
    engineStructureTestData.getMorphemeTemplates(),
    engineStructureTestData.getPatternTemplates(),
    engineStructureTestData.getAlterationTemplates(),
    engineStructureTestData.getConstructionTemplates()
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

function findRegisterProfileById(structure: EngineStructure, profileId: string): EngineRegisterProfile {
    const profile = structure.getRegisterProfiles().find((item) => item.getId() === profileId);

    if (profile === undefined) {
        throw new Error(`Expected register profile ${profileId} to exist.`);
    }

    return profile;
}


function getPatternCandidatesForSemanticFrame(
    structure: EngineStructure,
    frame: EngineSemanticFrame
): EnginePattern[] {
    return structure.getPatterns().filter((pattern) =>
        frame.getIsEnabled() &&
        pattern.getIsEnabled() &&
        !frame.getBlockedConstructionTypes().includes(pattern.getConstructionType()) &&
        !hasSharedValue(frame.getBlockedPatternTags(), pattern.getTags()) &&
        (
            frame.getPreferredPatternTags().length === 0 ||
            hasSharedValue(frame.getPreferredPatternTags(), pattern.getTags()) ||
            frame.getPreferredConstructionTypes().includes(pattern.getConstructionType())
        )
    );
}

function getPatternCandidatesForRegisterProfile(
    structure: EngineStructure,
    profile: EngineRegisterProfile
): EnginePattern[] {
    return structure.getPatterns().filter((pattern) =>
        profile.getIsEnabled() &&
        pattern.getIsEnabled() &&
        !profile.getBlockedConstructionTypes().includes(pattern.getConstructionType()) &&
        !hasSharedValue(profile.getBlockedPatternTags(), pattern.getTags()) &&
        !hasSharedValue(profile.getBlockedNaturalnessTags(), pattern.getNaturalnessTags()) &&
        (
            profile.getPreferredPatternTags().length === 0 ||
            hasSharedValue(profile.getPreferredPatternTags(), pattern.getTags()) ||
            profile.getPreferredConstructionTypes().includes(pattern.getConstructionType()) ||
            hasSharedValue(profile.getPreferredNaturalnessTags(), pattern.getNaturalnessTags())
        )
    );
}

function getMorphemeCandidatesForRegisterProfile(
    structure: EngineStructure,
    profile: EngineRegisterProfile
): EngineMorpheme[] {
    return structure.getMorphemes().filter((morpheme) =>
        profile.getIsEnabled() &&
        morpheme.getIsEnabled() &&
        !profile.getBlockedFormalities().includes(morpheme.getFormality()) &&
        !profile.getBlockedCategories().includes(morpheme.getCategory()) &&
        !hasSharedValue(profile.getBlockedTags(), morpheme.getTags()) &&
        !hasSharedValue(profile.getBlockedNaturalnessTags(), morpheme.getNaturalnessTags())
    );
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
        featureDemoStructure.getSemanticFrames(),
        featureDemoStructure.getRegisterProfiles(),
        featureDemoStructure.getNaturalnessTags(),
        featureDemoStructure.getVariationControl(),
        featureDemoStructure.getMorphemeTemplates(),
        featureDemoStructure.getPatternTemplates(),
        featureDemoStructure.getAlterationTemplates(),
        featureDemoStructure.getConstructionTemplates()
    );
}

function runSemanticFrameDemo(): void {
    printSection("Semantic Frames");

    const cafeOrderFrame = new EngineSemanticFrame(
        "cafeOrder",
        ["drink", "cafe_related", "drink_counter"],
        ["instrument_host"],
        ["Drink", "Quantity", "Counter"],
        [],
        ["request", "counter", "spoken"],
        ["instrumental_direction"],
        ["Request"],
        [],
        1.5,
        true,
        "Cafe/order context: prefer drinks, counters, and request patterns."
    );
    const locationDescriptionFrame = new EngineSemanticFrame(
        "locationDescription",
        ["person_compatible", "location"],
        ["drink_counter"],
        ["Person", "DescriptiveState", "LocationDirection"],
        ["Counter"],
        ["description", "location"],
        ["counter"],
        ["Location"],
        ["Request"],
        1.5,
        true,
        "Location/description context: prefer people, descriptions, and places."
    );

    const cafePatterns = getPatternCandidatesForSemanticFrame(featureDemoStructure, cafeOrderFrame);
    const locationPatterns = getPatternCandidatesForSemanticFrame(featureDemoStructure, locationDescriptionFrame);

    assert(cafePatterns.some((pattern) => pattern.getId() === "cafeDrinkRequestFeature"), "Cafe frame should include cafeDrinkRequestFeature.");
    assert(cafePatterns.some((pattern) => pattern.getId() === "cafePreferenceFeature"), "Cafe frame should include cafePreferenceFeature.");
    assert(locationPatterns.some((pattern) => pattern.getId() === "personLocationFeature"), "Location frame should include personLocationFeature.");
    assert(locationPatterns.some((pattern) => pattern.getId() === "schoolLocationFeature"), "Location frame should include schoolLocationFeature.");

    const cafeStructure = createFocusedStructure("cafeOrderFeatureDemo", cafePatterns);
    const locationStructure = createFocusedStructure("locationDescriptionFeatureDemo", locationPatterns);

    console.log(`Semantic Frame 1: ${cafeOrderFrame.getId()}`);
    console.log(`Preferred tags: ${cafeOrderFrame.getPreferredTags().join(", ")}`);
    console.log(`Candidate patterns: ${cafePatterns.map((pattern) => pattern.getId()).join(", ")}`);
    printGeneratedOutput("Generation 1", generator.generateFromPatternId(cafeStructure, "cafeDrinkRequestFeature"));
    printGeneratedOutput("Generation 2", generator.generateFromPatternId(cafeStructure, "cafePreferenceFeature"));

    console.log(`\nSemantic Frame 2: ${locationDescriptionFrame.getId()}`);
    console.log(`Preferred tags: ${locationDescriptionFrame.getPreferredTags().join(", ")}`);
    console.log(`Candidate patterns: ${locationPatterns.map((pattern) => pattern.getId()).join(", ")}`);
    printGeneratedOutput("Generation 1", generator.generateFromPatternId(locationStructure, "personLocationFeature"));
    printGeneratedOutput("Generation 2", generator.generateFromPatternId(locationStructure, "schoolLocationFeature"));

    console.log("Semantic frame checks passed.");
}

function runRegisterDemo(): void {
    printSection("Registers");

    const politeProfile = findRegisterProfileById(featureDemoStructure, "politeConversation");
    const casualProfile = findRegisterProfileById(featureDemoStructure, "casualConversation");

    const politePatterns = getPatternCandidatesForRegisterProfile(featureDemoStructure, politeProfile);
    const casualMorphemes = getMorphemeCandidatesForRegisterProfile(featureDemoStructure, casualProfile);

    assert(politePatterns.length > 0, "Polite profile should produce pattern candidates.");
    assert(casualMorphemes.every((morpheme) => morpheme.getFormality() !== "formal"), "Casual profile should block formal morphemes.");

    console.log(`Register Profile 1: ${politeProfile.getId()}`);
    console.log(`Preferred formalities: ${politeProfile.getPreferredFormalities().join(", ")}`);
    console.log(`Blocked formalities: ${politeProfile.getBlockedFormalities().join(", ")}`);
    console.log(`Candidate patterns: ${politePatterns.map((pattern) => pattern.getId()).join(", ")}`);
    printGeneratedOutput(
        "Generation 1",
        generator.generateFromPatternId(createFocusedStructure("politeRegisterFeatureDemo", politePatterns), politePatterns[0].getId())
    );

    console.log(`\nRegister Profile 2: ${casualProfile.getId()}`);
    console.log(`Preferred formalities: ${casualProfile.getPreferredFormalities().join(", ")}`);
    console.log(`Blocked formalities: ${casualProfile.getBlockedFormalities().join(", ")}`);
    console.log(`Allowed morpheme sample: ${casualMorphemes.slice(0, 8).map((morpheme) => morpheme.getId()).join(", ")}`);

    console.log("Register profile checks passed.");
}

function runNaturalnessDemo(): void {
    printSection("Naturalness");

    const profile = findRegisterProfileById(featureDemoStructure, "politeConversation");
    const coffee = findMorphemeById(featureDemoStructure, "coffee");
    const bread = findMorphemeById(featureDemoStructure, "bread");
    const preferencePattern = findPatternById(featureDemoStructure, "cafePreferenceFeature");
    const requestPattern = findPatternById(featureDemoStructure, "requestCountedDrink");

    coffee.setNaturalnessTags(["common_spoken", "learner_friendly"]);
    bread.setNaturalnessTags(["awkward_combo"]);
    preferencePattern.setNaturalnessTags(["learner_friendly"]);
    requestPattern.setNaturalnessTags(["awkward_combo"]);

    const allowedMorphemes = getMorphemeCandidatesForRegisterProfile(featureDemoStructure, profile);
    const allowedPatterns = getPatternCandidatesForRegisterProfile(featureDemoStructure, profile);

    assert(allowedMorphemes.includes(coffee), "Common spoken coffee should be allowed.");
    assert(!allowedMorphemes.includes(bread), "Awkward bread should be blocked by polite profile.");
    assert(allowedPatterns.includes(preferencePattern), "Learner-friendly preference pattern should be allowed.");
    assert(!allowedPatterns.includes(requestPattern), "Awkward request pattern should be blocked by polite profile.");

    console.log(`Editable naturalness list: ${featureDemoStructure.getNaturalnessTags().join(", ")}`);
    console.log(`Morpheme kept: ${coffee.getId()} -> ${coffee.getNaturalnessTags().join(", ")}`);
    console.log(`Morpheme blocked: ${bread.getId()} -> ${bread.getNaturalnessTags().join(", ")}`);
    console.log(`Pattern kept: ${preferencePattern.getId()} -> ${preferencePattern.getNaturalnessTags().join(", ")}`);
    console.log(`Pattern blocked: ${requestPattern.getId()} -> ${requestPattern.getNaturalnessTags().join(", ")}`);
    printGeneratedOutput(
        "Naturalness-filtered generation",
        generator.generateFromPatternId(createFocusedStructure("naturalnessFeatureDemo", allowedPatterns), preferencePattern.getId())
    );

    console.log("Naturalness checks passed.");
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
            new EngineSlot(
                "likedDrink",
                "Drink",
                "Object",
                true,
                ["cafe_related"],
                ["drink_counter"],
                1,
                null,
                null,
                "Drink named outright rather than described by tags.",
                [],
                null,
                null,
                null,
                [...explicitDrinkIds, "teacher"]
            ),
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
            new EngineSlot(
                "likedDrink",
                "Drink",
                "Object",
                true,
                ["cafe_related"],
                [],
                1,
                null,
                null,
                "Every cafe drink, plus water by name.",
                [],
                null,
                null,
                null,
                ["water"]
            ),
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
            new EngineSlot("countedNoun", "Drink", "CountedNoun", true, ["cafe_related", "drink_counter"], [], 1, null, null, "Cafe drink to order."),
            new EngineSlot("countedQuantity", "Quantity", "CountedQuantity", false, ["counted_quantity"], [], 0.5, null, null, "Quantity that may be dropped."),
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
                "Counter that cannot stand without its quantity.",
                [],
                null,
                null,
                null,
                [],
                "countedQuantity"
            ),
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
            new EngineSlot("countedNoun", "Drink", "CountedNoun", true, ["cafe_related", "drink_counter"], [], 1, null, null, "Cafe drink to order."),
            new EngineSlot("countedQuantity", "Quantity", "CountedQuantity", false, ["counted_quantity"], [], 0.5, null, null, "Quantity that may be dropped."),
            new EngineSlot(
                "counterClassifier", "Counter", "CounterClassifier", true, ["drink_counter"], [], 1,
                "countedNoun", "counter_generic", "Counter tied to the quantity.",
                [], null, null, null, [], "countedQuantity"
            ),
            new EngineSlot(
                "pluralS", "", "", false, [], [], 1, null, null,
                "English plural ending carried by the pattern.",
                [], null, null, null, [], "countedQuantity", "literal", "", "s"
            ),
            new EngineSlot(
                "ofWord", "", "", false, [], [], 1, null, null,
                "English preposition with no Korean counterpart.",
                [], null, null, null, [], "countedQuantity", "literal", "", "of"
            ),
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
            new EngineSlot("countedNoun", "Drink", "CountedNoun", true, ["cafe_related", "drink_counter"], [], 1, null, null, "Cafe drink to order."),
            new EngineSlot("countedQuantity", "Quantity", "CountedQuantity", false, ["counted_quantity"], [], 0.5, null, null, "Quantity that may be dropped."),
            new EngineSlot(
                "counterClassifier", "Counter", "CounterClassifier", true, ["drink_counter"], [], 1,
                "countedNoun", "counter_generic", "Counter tied to noun and quantity.",
                [], null, null, null, [], "countedQuantity"
            ),
            new EngineSlot(
                "pluralLiteral", "", "", false, [], [], 1, null, null, "English plural ending.",
                [], null, null, null, [], "countedQuantity", "literal", "", "s"
            ),
            new EngineSlot(
                "ofLiteral", "", "", false, [], [], 1, null, null, "English preposition.",
                [], null, null, null, [], "countedQuantity", "literal", "", "of"
            ),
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

printHeader("FEATURES TEST");
runSemanticFrameDemo();
runRegisterDemo();
runNaturalnessDemo();
runExplicitMorphemeDemo();
runDependentSlotDemo();
runLiteralSlotDemo();
runLockedDependencyDemo();
runVariationDemo();
console.log("\nAll feature control tests passed.");
