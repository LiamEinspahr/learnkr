import { EngineGenerationProfile } from "../../engine/structure/engine-generation-profile/EngineGenerationProfile";
import { EnginePattern } from "../../engine/structure/engine-pattern/EnginePattern";
import { EngineStructure } from "../../engine/structure/EngineStructure";
import {
    describeEngineCardAvailability,
    getEngineCardAvailability,
} from "../cycle/engine/EngineCardAvailability";
import type { FlashcardNote } from "../structure/FlashcardNote";
import type { FlashcardTemplate } from "../structure/FlashcardNotetype";

let failureCount = 0;
let checkCount = 0;

function check(label: string, actual: unknown, expected: unknown): void {
    checkCount += 1;

    if (actual !== expected) {
        failureCount += 1;
        console.log(`  FAIL  ${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    }
}

function printSection(title: string): void {
    console.log(`\n////////////${title}/////////////`);
}

function buildStructure(options: { isEnabled?: boolean; patternEnabled?: boolean; profileEnabled?: boolean } = {}): EngineStructure {
    const pattern = new EnginePattern("order-drink", "request", "{drink} 주세요", "{drink}, please", [], options.patternEnabled ?? true, [], "");
    const profile = new EngineGenerationProfile({ id: "cafe", isEnabled: options.profileEnabled ?? true });

    return new EngineStructure(
        "test",
        [],
        [pattern],
        options.isEnabled ?? true,
        "",
        [profile],
        [],
        undefined,
        [],
        [],
        [],
        [],
        { speechLevel: ["casual", "polite"], tense: ["present", "past"] }
    );
}

function engineNote(instructions: FlashcardNote["engineInstructions"]): FlashcardNote {
    const now = new Date(2026, 0, 1);

    return { createdAt: now, engineInstructions: instructions, fields: {}, id: "e1", modifiedAt: now, notetypeId: "engine", tags: [] };
}

const template = (engineVariants: FlashcardTemplate["engineVariants"]): FlashcardTemplate => ({
    answerFormat: "", engineVariants, id: "t", name: "T", questionFormat: "",
});

const ready = engineNote({ generationProfileId: "cafe", patternId: "order-drink", pinnedVariants: { speechLevel: "polite" } });

printSection("Available");

check("valid note and template", getEngineCardAvailability(ready, template({ tense: "past" }), buildStructure()).status, "available");
check("no profile is fine", getEngineCardAvailability(engineNote({ generationProfileId: null, patternId: "order-drink", pinnedVariants: {} }), null, buildStructure()).status, "available");

printSection("Clear unavailable states");

check("no instructions", getEngineCardAvailability(engineNote(null), null, buildStructure()).status, "missingInstructions");
check("engine disabled", getEngineCardAvailability(ready, null, buildStructure({ isEnabled: false })).status, "engineDisabled");
check("pattern deleted", getEngineCardAvailability(engineNote({ generationProfileId: null, patternId: "gone", pinnedVariants: {} }), null, buildStructure()).status, "patternMissing");
check("pattern disabled", getEngineCardAvailability(ready, null, buildStructure({ patternEnabled: false })).status, "patternDisabled");
check("profile deleted", getEngineCardAvailability(engineNote({ generationProfileId: "gone", patternId: "order-drink", pinnedVariants: {} }), null, buildStructure()).status, "profileMissing");
check("profile disabled", getEngineCardAvailability(ready, null, buildStructure({ profileEnabled: false })).status, "profileDisabled");
check("template pins a removed group", getEngineCardAvailability(ready, template({ honorific: "yes" }), buildStructure()).status, "variantGroupMissing");
check("template pins a removed value", getEngineCardAvailability(ready, template({ tense: "future" }), buildStructure()).status, "variantValueMissing");
check("note pins a removed value", getEngineCardAvailability(engineNote({ generationProfileId: null, patternId: "order-drink", pinnedVariants: { speechLevel: "formal" } }), null, buildStructure()).status, "variantValueMissing");

printSection("Descriptions");

check(
    "missing pattern is described by id",
    describeEngineCardAvailability({ status: "patternMissing", patternId: "order-drink" }),
    "Pattern \"order-drink\" no longer exists."
);

console.log(`\nRan ${checkCount} checks.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} engine card availability check(s) failed.`);
}

console.log("All engine card availability checks passed.");
