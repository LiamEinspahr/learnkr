import { engineStructureTestData } from "../test-data/EngineStructureTestData";
import { EngineOrchestrator } from "../cycle/engine-orchestrator/EngineOrchestrator";

const orchestrator = new EngineOrchestrator(
    "testOrchestrator",
    "Manual test runner"
);

const morphemes = engineStructureTestData.getMorphemes();

for (const currPattern of engineStructureTestData.getPatterns()) {
    console.log("\n=========================================");
    console.log(`Pattern: ${currPattern.getId()}`);

    const output = orchestrator.resolvePattern(currPattern, morphemes);

    console.log(`Korean: ${output.getKorean()}`);
    console.log(`English: ${output.getEnglish()}`);
    console.log(`Complete: ${output.getIsComplete()}`);
    console.log("Resolved morphemes:", output.getResolvedSlotMorphemeIds());
    console.log("=========================================\n");
}
