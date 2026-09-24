/* Checks generation-profiles.json and pattern-retag.json before they are imported.

The profiles exist to stop one thing happening: a sentence that mixes registers because the
profile rolled casual and then chose a pattern whose ending is a fixed 거든요. So the headline
check is register purity - for every profile, every pattern it admits, and every roll it can
produce, the register on the surface of the sentence must be the register that was rolled.

Three supporting checks:

  - no orphans. Every pattern in the config is admitted by at least one profile, and every
    profile admits at least one pattern. A profile whose preferred tags match nothing is
    invisible in the UI and looks like a bug in the engine rather than in the data.
  - no bare predicates. A roll that reaches no ending renders the dictionary form, which is how
    the old formalPractice profile produced 먹다 on six patterns.
  - the real pipeline. EngineGenerator picking patterns and applying the profile itself, rather
    than the orchestrator being driven directly, so the register filter on the lexicon is
    exercised too.

Patterns are read as they will be AFTER pattern-retag.json is imported, because the whole design
rests on the polite_only and casual_only tags that file adds. */

import liveConfigRaw from "../../../engine-config-live-2026-09-22.json?raw";
import coveragePatternsRaw from "../../../coverage-patterns.json?raw";
import fixedPatternsRaw from "../../../fixed-patterns.json?raw";
import patternRetagRaw from "../../../pattern-retag.json?raw";
import alterationFixesRaw from "../../../alteration-fixes.json?raw";
import generationProfilesRaw from "../../../generation-profiles.json?raw";
import { EngineGenerator } from "../cycle/engine-generator/EngineGenerator";
import { EngineOrchestrator } from "../cycle/engine-orchestrator/EngineOrchestrator";
import { EngineRenderer } from "../cycle/engine-renderer/EngineRenderer";
import { EngineGenerationProfile } from "../structure/engine-generation-profile/EngineGenerationProfile";
import { doesProfileAllowPattern } from "../structure/engine-generation-profile/EngineGenerationProfileFilter";
import { EngineMorpheme } from "../structure/engine-morpheme/EngineMorpheme";
import { EnginePattern } from "../structure/engine-pattern/EnginePattern";
import { EngineSlot } from "../structure/engine-slot/EngineSlot";
import { EngineStructure } from "../structure/EngineStructure";
import type { EngineAlterationDefinition } from "../structure/engine-alteration-definition/EngineAlterationDefinition";
import type { EngineConstructionType } from "../structure/engine-pattern/EngineConstructionType";
import type { EngineGenerationProfileInput } from "../structure/engine-generation-profile/EngineGenerationProfileFields";
import type { EngineMorphemeInput } from "../structure/engine-morpheme/EngineMorphemeFields";
import type { EngineSlotInput } from "../structure/engine-slot/EngineSlotFields";
import type { EngineVariantSelection } from "../structure/engine-variant/EngineVariant";

let failureCount = 0;
let checkCount = 0;

function printSection(title: string): void {
    console.log(`\n////////////${title}/////////////`);
}

function fail(message: string): void {
    failureCount += 1;
    console.log(`  FAIL  ${message}`);
}

function expect(label: string, condition: boolean): void {
    checkCount += 1;

    if (!condition) {
        fail(label);
    }
}

type PatternData = {
    id: string;
    constructionType: string;
    koreanTemplate: string;
    englishTemplate: string;
    englishTemplatesByVariant: Record<string, string>;
    slots: Array<EngineSlotInput & { id: string }>;
    isEnabled: boolean;
    tags: string[];
    notes: string;
    naturalnessTags: string[];
};

const live = JSON.parse(liveConfigRaw) as {
    patterns: PatternData[];
    morphemes: EngineMorphemeInput[];
    alterationDefinitions: EngineAlterationDefinition[];
    naturalnessTags: string[];
    configLists: { constructionTypes: string[]; tags: string[] };
};

const coverage = JSON.parse(coveragePatternsRaw) as {
    patterns: PatternData[];
    configLists: { tags: string[] };
};

const fixedPatterns = JSON.parse(fixedPatternsRaw) as { patterns: PatternData[] };
const retag = JSON.parse(patternRetagRaw) as {
    patterns: PatternData[];
    configLists: { tags: string[] };
};
const fixes = JSON.parse(alterationFixesRaw) as { alterationDefinitions: EngineAlterationDefinition[] };
const profileFile = JSON.parse(generationProfilesRaw) as { generationProfiles: EngineGenerationProfileInput[] };

const patchedIds = new Set(fixes.alterationDefinitions.map((definition) => definition.id));
const definitions = [
    ...live.alterationDefinitions.filter((definition) => !patchedIds.has(definition.id)),
    ...fixes.alterationDefinitions,
];

/* Later wins, which is the order the imports happen in: the live export, then the ten rewritten
patterns, then the 66 new ones, then the retag. */
const patternsById = new Map<string, PatternData>();

for (const group of [live.patterns, fixedPatterns.patterns, coverage.patterns, retag.patterns]) {
    for (const pattern of group) {
        patternsById.set(pattern.id, pattern);
    }
}

const patterns = [...patternsById.values()];
const knownTags = new Set([...live.configLists.tags, ...coverage.configLists.tags, ...retag.configLists.tags]);
const knownConstructionTypes = new Set(live.configLists.constructionTypes);
const knownNaturalnessTags = new Set(live.naturalnessTags);

const morphemes = live.morphemes.map((input) => new EngineMorpheme(input));
const orchestrator = new EngineOrchestrator("generationProfilesTest", "");
const renderer = new EngineRenderer("generationProfilesTest", "");

function buildPattern(data: PatternData): EnginePattern {
    return new EnginePattern(
        data.id,
        data.constructionType as EngineConstructionType,
        data.koreanTemplate,
        data.englishTemplate,
        data.slots.map((item) => new EngineSlot(item)),
        data.isEnabled,
        data.tags,
        data.notes,
        data.naturalnessTags,
        data.englishTemplatesByVariant
    );
}

function lockToFallbacks(data: PatternData): Record<string, string> {
    const locked: Record<string, string> = {};

    for (const item of data.slots) {
        if (item.kind === "literal") continue;
        if (item.fallbackMorphemeId === null || item.fallbackMorphemeId === undefined) continue;

        locked[item.id] = item.fallbackMorphemeId;
    }

    return locked;
}

/* The profile has to be handed in, not left null. Some slots draw a morpheme that carries its own
register - currentTime picks between 이야, 이에요 and 입니다 from the Copula category - and only the
profile's register filter keeps that choice in step with the roll. A harness that skips the
profile reports those patterns as broken when they are not. */
function render(
    data: PatternData,
    variants: EngineVariantSelection,
    profile: EngineGenerationProfile | null = null
): string {
    const pattern = buildPattern(data);
    const resolved = orchestrator.resolvePattern(
        pattern,
        morphemes,
        definitions,
        lockToFallbacks(data),
        profile,
        variants
    );

    return renderer.renderTemplate(pattern.getKoreanTemplate(), resolved.koreanSlotValues);
}

/* 죠 is 지요 contracted, so a sentence ending in it is 해요체 even though the 요 is gone as a
separate syllable. Trailing punctuation is stripped first: 가도 돼요? is still polite. */
function registerOf(korean: string): string {
    const text = korean.replace(/[?!.…]+$/u, "").trim();

    if (text.endsWith("니다")) return "formal";
    if (text.endsWith("요") || text.endsWith("죠")) return "polite";

    return "casual";
}

function isBare(korean: string): boolean {
    const text = korean.replace(/[?!.…]+$/u, "").trim();

    return text.endsWith("다") && !text.endsWith("니다");
}

const profiles = profileFile.generationProfiles.map((input) => new EngineGenerationProfile(input));

/* ------------------------------------------------------------------ structure */

printSection("Profile structure");

const seenIds = new Set<string>();

for (const profile of profiles) {
    const id = profile.getId();

    expect(`${id} appears twice`, !seenIds.has(id));
    seenIds.add(id);

    const speechLevels = profile.getVariants()["speechLevel"] ?? [];
    const tenses = profile.getVariants()["tense"] ?? [];

    expect(`${id} rolls no speech level`, speechLevels.length > 0);
    expect(`${id} rolls no tense`, tenses.length > 0);

    for (const level of speechLevels) {
        expect(`${id} rolls unknown speech level "${level}"`, ["casual", "polite", "formal"].includes(level));
    }

    for (const tense of tenses) {
        expect(`${id} rolls unknown tense "${tense}"`, ["present", "past", "future"].includes(tense));
    }

    /* The construction axis is deliberately absent everywhere: a definition claiming a group
    still applies when the roll leaves that group alone, and only hedgedOpinion lists two
    definitions in the construction bucket. Pinning it was doing nothing in five old profiles. */
    expect(
        `${id} pins the construction axis, which this design deliberately leaves alone`,
        profile.getVariants()["construction"] === undefined
    );

    for (const tag of [...profile.getPreferredPatternTags(), ...profile.getBlockedPatternTags()]) {
        expect(`${id} names unknown pattern tag "${tag}"`, knownTags.has(tag));
    }

    for (const type of [...profile.getPreferredConstructionTypes(), ...profile.getBlockedConstructionTypes()]) {
        expect(`${id} names unknown construction type "${type}"`, knownConstructionTypes.has(type));
    }

    for (const tag of [...profile.getPreferredNaturalnessTags(), ...profile.getBlockedNaturalnessTags()]) {
        expect(`${id} names unknown naturalness tag "${tag}"`, knownNaturalnessTags.has(tag));
    }
}

console.log(`${profiles.length} profiles, all fields resolve.`);

/* ------------------------------------------------------------------ the retag */

printSection("Retag");

const politeOnly = new Set<string>();
const casualOnly = new Set<string>();

for (const pattern of patterns) {
    if (pattern.tags.includes("polite_only")) politeOnly.add(pattern.id);
    if (pattern.tags.includes("casual_only")) casualOnly.add(pattern.id);
}

/* One throwaway profile per speech level, so the register filter narrows the register-carrying
morphemes and the classification is deterministic rather than a coin toss on currentTime. */
const probeProfiles = new Map(
    ["casual", "polite", "formal"].map((level) => [
        level,
        new EngineGenerationProfile({
            id: `probe_${level}`,
            variants: { speechLevel: [level], tense: ["present", "past", "future"] },
        }),
    ])
);

/* Derived, not listed: every pattern is generated at all three speech levels and the tag is
checked against what came out. A retag list maintained by hand would drift the first time a
pattern's ending changed. */
for (const pattern of patterns) {
    const emitted = new Set<string>();

    for (const tense of ["present", "past", "future"]) {
        for (const speechLevel of ["casual", "polite", "formal"]) {
            const korean = render(pattern, { speechLevel, tense }, probeProfiles.get(speechLevel) ?? null);

            if (isBare(korean)) continue;

            emitted.add(registerOf(korean));
        }
    }

    const fixedAt = emitted.size === 1 ? [...emitted][0] : null;

    checkCount += 1;

    if (fixedAt === "polite" && !politeOnly.has(pattern.id)) {
        fail(`${pattern.id} always emits polite (${render(pattern, { speechLevel: "casual", tense: "present" }, probeProfiles.get("casual") ?? null)}) but is not tagged polite_only`);
    } else if (fixedAt === "casual" && !casualOnly.has(pattern.id)) {
        fail(`${pattern.id} always emits casual (${render(pattern, { speechLevel: "polite", tense: "present" }, probeProfiles.get("polite") ?? null)}) but is not tagged casual_only`);
    } else if (fixedAt === "formal") {
        fail(`${pattern.id} always emits formal, which no tag covers yet`);
    } else if (fixedAt === null && (politeOnly.has(pattern.id) || casualOnly.has(pattern.id))) {
        fail(`${pattern.id} is tagged register-fixed but responds to the roll`);
    }
}

console.log(`${politeOnly.size} patterns tagged polite_only, ${casualOnly.size} tagged casual_only, both verified against the generator.`);

/* ------------------------------------------------------------------ admission */

printSection("What each profile admits");

const admittedBy = new Map<string, PatternData[]>();
const coveredPatternIds = new Set<string>();

for (const profile of profiles) {
    const admitted = patterns.filter((data) => doesProfileAllowPattern(profile, buildPattern(data)));

    admittedBy.set(profile.getId(), admitted);

    for (const data of admitted) {
        coveredPatternIds.add(data.id);
    }

    const levels = (profile.getVariants()["speechLevel"] ?? []).join("/");
    const tenses = profile.getVariants()["tense"] ?? [];
    const tenseLabel = tenses.length === 3 ? "all tenses" : tenses.join("/");

    console.log(
        `  ${profile.getId().padEnd(22)} ${String(admitted.length).padStart(3)} patterns   ` +
        `${levels.padEnd(20)} ${tenseLabel}`
    );

    expect(`${profile.getId()} admits no patterns at all`, admitted.length > 0);
}

for (const data of patterns) {
    expect(`${data.id} is admitted by no profile`, coveredPatternIds.has(data.id));
}

console.log(`\nEvery one of the ${patterns.length} patterns is admitted by at least one profile.`);

/* ------------------------------------------------------------------ register purity */

printSection("Register purity");

let purityChecks = 0;

for (const profile of profiles) {
    const levels = profile.getVariants()["speechLevel"] ?? [];
    const tenses = profile.getVariants()["tense"] ?? [];

    for (const data of admittedBy.get(profile.getId()) ?? []) {
        for (const speechLevel of levels) {
            for (const tense of tenses) {
                const korean = render(data, { speechLevel, tense }, profile);

                purityChecks += 1;
                checkCount += 1;

                if (isBare(korean)) {
                    fail(
                        `${profile.getId()} / ${data.id} at ${speechLevel} ${tense} renders the ` +
                        `dictionary form: ${korean}`
                    );
                    continue;
                }

                const emitted = registerOf(korean);

                if (emitted !== speechLevel) {
                    fail(
                        `${profile.getId()} rolled ${speechLevel} but ${data.id} emitted ` +
                        `${emitted}: ${korean}`
                    );
                }
            }
        }
    }
}

console.log(`${purityChecks} profile x pattern x roll combinations, every one in the register it rolled.`);

/* ------------------------------------------------------------------ the real pipeline */

printSection("Generation through EngineGenerator");

const structure = new EngineStructure(
    "generationProfilesTest",
    morphemes,
    patterns.map(buildPattern),
    true,
    "",
    profiles,
    live.naturalnessTags
);

const generator = new EngineGenerator("generationProfilesTest", "");

let generatedCount = 0;

for (const profile of profiles) {
    for (const data of admittedBy.get(profile.getId()) ?? []) {
        for (let run = 0; run < 10; run += 1) {
            const output = generator.generateFromPatternId(
                structure,
                data.id,
                definitions,
                {},
                profile.getId()
            );

            checkCount += 1;
            generatedCount += 1;

            if (output === null) {
                fail(`${data.id} produced nothing under ${profile.getId()}`);
                continue;
            }

            if (!output.getIsComplete()) {
                fail(`${data.id} was incomplete under ${profile.getId()}: ${output.getKorean()}`);
                continue;
            }

            /* The unpinned pool can reach words the fallback never does, so the register check
            is repeated here rather than trusted from the pinned pass. */
            const korean = output.getKorean();
            const rolled = output.getActiveVariants()["speechLevel"];

            if (rolled === undefined || isBare(korean)) {
                fail(`${data.id} under ${profile.getId()} rolled no level or rendered bare: ${korean}`);
                continue;
            }

            if (registerOf(korean) !== rolled) {
                fail(
                    `${profile.getId()} rolled ${rolled} but ${data.id} emitted ` +
                    `${registerOf(korean)}: ${korean}`
                );
            }
        }
    }
}

console.log(`${generatedCount} sentences through the full pipeline, register filter included.`);

/* ------------------------------------------------------------------ sample output */

printSection("One sentence per profile");

for (const profile of profiles) {
    const admitted = admittedBy.get(profile.getId()) ?? [];
    const sample = admitted[Math.floor(admitted.length / 2)];

    if (sample === undefined) continue;

    const speechLevel = (profile.getVariants()["speechLevel"] ?? ["polite"])[0];
    const tense = (profile.getVariants()["tense"] ?? ["present"])[0];

    console.log(`  ${profile.getId().padEnd(22)} ${render(sample, { speechLevel, tense }, profile)}`);
}

/* ------------------------------------------------------------------ */

printSection("Result");

console.log(`Ran ${checkCount} checks across ${profiles.length} profiles and ${patterns.length} patterns.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} generation-profile check(s) failed.`);
}

console.log("All generation-profile checks passed.");
