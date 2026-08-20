import { engineStructureTestData } from "../test-data/EngineStructureTestData";
import { EngineOrchestrator } from "../cycle/engine-orchestrator/EngineOrchestrator";

const orchestrator = new EngineOrchestrator(
    "testOrchestrator",
    "Manual test runner"
);

const morphemes = engineStructureTestData.getMorphemes();

for (const currPattern of engineStructureTestData.getPatterns()) {
    console.log("\n=========================================");
    orchestrator.resolvePattern(currPattern, morphemes);
    console.log("=========================================\n");
}