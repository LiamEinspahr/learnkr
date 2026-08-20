import { EngineGenerator } from "../cycle/engine-generator/EngineGenerator";
import { EngineStructure } from "../structure/EngineStructure";
import { EngineMorpheme } from "../structure/engine-morpheme/EngineMorpheme";
import { EnginePattern } from "../structure/engine-pattern/EnginePattern";
import { EngineRegisterProfile } from "../structure/engine-register-profile/EngineRegisterProfile";
import { EngineSemanticFrame } from "../structure/engine-semantic-frame/EngineSemanticFrame";
import { EngineSlot } from "../structure/engine-slot/EngineSlot";
import { EngineVariationControl } from "../structure/engine-variation-control/EngineVariationControl";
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
    engineStructureTestData.getVariationControls(),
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

function findVariationControlById(structure: EngineStructure, variationControlId: string): EngineVariationControl {
    const variationControl = structure.getVariationControls().find((item) =>
        item.getId() === variationControlId
    );

    if (variationControl === undefined) {
        throw new Error(`Expected variation control ${variationControlId} to exist.`);
    }

    return variationControl;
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

function getPatternCandidatesForVariation(
    structure: EngineStructure,
    variationControl: EngineVariationControl
): EnginePattern[] {
    return structure.getPatterns().filter((pattern) => {
        const lockedPatternId = variationControl.getLockedPatternId();

        if (lockedPatternId !== null && pattern.getId() !== lockedPatternId) {
            return false;
        }

        if (variationControl.getBlockedPatternIds().includes(pattern.getId())) {
            return false;
        }

        if (variationControl.getBlockedConstructionTypes().includes(pattern.getConstructionType())) {
            return false;
        }

        return pattern.getIsEnabled();
    });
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
        featureDemoStructure.getVariationControls(),
        featureDemoStructure.getMorphemeTemplates(),
        featureDemoStructure.getPatternTemplates(),
        featureDemoStructure.getAlterationTemplates(),
        featureDemoStructure.getConstructionTemplates()
    );
}

function createStructureWithOnlyOneDrink(
    id: string,
    patterns: EnginePattern[],
    drinkMorphemeId: string
): EngineStructure {
    const focusedMorphemes = featureDemoStructure.getMorphemes().filter((morpheme) =>
        morpheme.getCategory() !== "Drink" || morpheme.getId() === drinkMorphemeId
    );

    return createFocusedStructure(id, patterns, focusedMorphemes);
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

function runVariationDemo(): void {
    printSection("Variation Test");

    const samePatternControl = findVariationControlById(featureDemoStructure, "samePatternNewMorphemes");
    const politeRegisterControl = findVariationControlById(featureDemoStructure, "politeRegisterVariation");

    samePatternControl.setLockedPatternId("cafePreferenceFeature");
    samePatternControl.setBlockedConstructionTypes(["Request"]);
    samePatternControl.setPreferredMorphemeIds(["coffee", "water", "tea", "juice", "latte"]);

    const samePatternCandidates = getPatternCandidatesForVariation(featureDemoStructure, samePatternControl);

    assert(samePatternCandidates.length === 1, "Locked variation should only keep one pattern.");
    assert(samePatternCandidates[0].getId() === "cafePreferenceFeature", "Locked pattern should be cafePreferenceFeature.");
    assert(politeRegisterControl.getTargetRegisterProfileId() === "politeConversation", "Polite variation should target politeConversation.");

    console.log(`Variation Control 1: ${samePatternControl.getId()}`);
    console.log(`Mode: ${samePatternControl.getMode()}`);
    console.log(`Forced to keep pattern: ${samePatternControl.getLockedPatternId()}`);
    console.log(`Preferred morphemes to vary through: ${samePatternControl.getPreferredMorphemeIds().join(", ")}`);
    console.log("Forced changed morpheme: coffee");
    printGeneratedOutput(
        "Generation 1",
        generator.generateFromPatternId(
            createStructureWithOnlyOneDrink("samePatternCoffeeVariationDemo", samePatternCandidates, "coffee"),
            "cafePreferenceFeature"
        )
    );
    console.log("Forced changed morpheme: tea");
    printGeneratedOutput(
        "Generation 2",
        generator.generateFromPatternId(
            createStructureWithOnlyOneDrink("samePatternTeaVariationDemo", samePatternCandidates, "tea"),
            "cafePreferenceFeature"
        )
    );
    console.log("Forced changed morpheme: juice");
    printGeneratedOutput(
        "Generation 3",
        generator.generateFromPatternId(
            createStructureWithOnlyOneDrink("samePatternJuiceVariationDemo", samePatternCandidates, "juice"),
            "cafePreferenceFeature"
        )
    );

    console.log(`\nVariation Control 2: ${politeRegisterControl.getId()}`);
    console.log(`Mode: ${politeRegisterControl.getMode()}`);
    console.log(`Forced target register: ${politeRegisterControl.getTargetRegisterProfileId()}`);
    console.log("This control is stored and readable; generator behavior will use it once variation execution is wired in.");

    console.log("Variation control checks passed.");
}

printHeader("FEATURES TEST");
runSemanticFrameDemo();
runRegisterDemo();
runNaturalnessDemo();
runVariationDemo();
console.log("\nAll feature control tests passed.");
