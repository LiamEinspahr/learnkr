/* Which alteration definitions mishandle an irregular stem?

A report, not a test: it prints and always exits 0, because most of what it finds is in definitions
this branch does not change. It exists because the coverage patterns constrain several slot pools
to dodge exactly these gaps, and a constraint is only defensible if the gap it dodges is written
down somewhere.

The method is mechanical. Each definition is applied to a probe word whose stem has to be rebuilt
before the ending lands, and the result is checked for the un-rebuilt stem still sitting there:

  듣다  ㄷ irregular   the ㄷ must become ㄹ before a vowel      들어요,   not 듣어요
  춥다  ㅂ irregular   the ㅂ drops and 우 appears               추워요,   not 춥어요
  그렇다 ㅎ irregular   the ㅎ drops                              그래요,   not 그렇어요
  만들다 ㄹ stem        the ㄹ drops before ㄴ, ㅂ, ㅅ and 오        만드네,   not 만들네

A definition that leaves the probe stem intact in front of a vowel-initial ending has no branch
for that irregular. The check is deliberately crude - it looks for the dictionary stem followed by
a vowel-initial syllable - so read the output rather than trusting the verdict.

Usage:
  npm run engine:audit:irregulars
*/

import liveConfigRaw from "../../../engine-config-live-2026-09-22.json?raw";
import { EngineAlteration } from "../cycle/engine-alteration/EngineAlteration";
import { EngineMorpheme } from "../structure/engine-morpheme/EngineMorpheme";
import { EngineSlot } from "../structure/engine-slot/EngineSlot";
import type { EngineAlterationDefinition } from "../structure/engine-alteration-definition/EngineAlterationDefinition";
import type { EngineMorphemeCategory } from "../structure/engine-morpheme/EngineMorphemeCategory";
import type { EngineMorphemeInput } from "../structure/engine-morpheme/EngineMorphemeFields";
import type { ResolvedEngineSlot } from "../structure/engine-resolved-slot/ResolvedEngineSlot";

const live = JSON.parse(liveConfigRaw) as {
    alterationDefinitions: EngineAlterationDefinition[];
    morphemes: EngineMorphemeInput[];
};

const alteration = new EngineAlteration("irregularAudit", "", live.alterationDefinitions);

type Probe = {
    label: string;
    korean: string;
    /* The syllable that must no longer appear directly before a vowel once the stem is rebuilt. */
    intactStem: string;
    tags: string[];
    categories: EngineMorphemeCategory[];
};

const PROBES: Probe[] = [
    { label: "ㄷ", korean: "듣다", intactStem: "듣", tags: ["digeut_irregular", "verb_transitive"], categories: ["Action"] },
    { label: "ㅂ", korean: "춥다", intactStem: "춥", tags: ["bieup_irregular", "weather_state", "feeling"], categories: ["DescriptiveState"] },
    { label: "ㅎ", korean: "그렇다", intactStem: "그렇", tags: ["hieut_irregular", "feeling"], categories: ["DescriptiveState"] },
    { label: "ㄹ", korean: "만들다", intactStem: "만들", tags: ["verb_transitive", "verb_creation"], categories: ["Action"] },
];

/* 으 is included: a rule that inserts 으 after a ㄷ or ㅂ stem without rebuilding it first is
making the same mistake as one that appends a bare vowel. */
const VOWEL_INITIAL = /^[아어었었으은을움우워요이야에애애]/u;

/* ㄹ drops only before these, so 만들거든요 is correct and 만들네 is not. */
const RIEUL_DROPPERS = /^[ㄴㅂㅅ오는니세네냐]/u;

function run(definitionId: string, probe: Probe): string | null {
    const category = probe.categories[0];
    const morpheme = new EngineMorpheme({
        id: `probe_${probe.korean}`,
        korean: probe.korean,
        category,
        tags: probe.tags,
    });

    const resolvedSlots: Record<string, ResolvedEngineSlot> = {
        target: {
            slot: new EngineSlot({
                id: "target",
                category,
                alterationDefinitionIds: [definitionId],
            }),
            morpheme,
            korean: probe.korean,
            english: "",
            isIncluded: true,
            needsAlteration: true,
            exclusionReason: null,
        },
    };

    const out = alteration.alterResolvedSlots(resolvedSlots, {}).target.korean;

    /* Nothing happened, which means no rule matched this category - not a gap, just out of
    scope for that definition. */
    return out === probe.korean ? null : out;
}

function looksWrong(probe: Probe, output: string): boolean {
    const index = output.indexOf(probe.intactStem);

    if (index === -1) {
        return false;
    }

    const after = output.slice(index + probe.intactStem.length);

    if (probe.label === "ㄹ") {
        return RIEUL_DROPPERS.test(after);
    }

    return VOWEL_INITIAL.test(after);
}

const findings: Array<{ definitionId: string; probe: string; output: string }> = [];

for (const definition of live.alterationDefinitions) {
    for (const probe of PROBES) {
        const output = run(definition.id, probe);

        if (output === null) continue;
        if (!looksWrong(probe, output)) continue;

        findings.push({ definitionId: definition.id, probe: `${probe.label} ${probe.korean}`, output });
    }
}

console.log(`\n////////////Irregular coverage across ${live.alterationDefinitions.length} definitions/////////////\n`);

const byDefinition = new Map<string, Array<{ probe: string; output: string }>>();

for (const finding of findings) {
    const existing = byDefinition.get(finding.definitionId) ?? [];

    existing.push({ probe: finding.probe, output: finding.output });
    byDefinition.set(finding.definitionId, existing);
}

for (const [definitionId, cases] of [...byDefinition].sort()) {
    console.log(`  ${definitionId}`);

    for (const item of cases) {
        console.log(`      ${item.probe.padEnd(8)} -> ${item.output}`);
    }
}

console.log(
    `\n  ${byDefinition.size} definition(s) with at least one unhandled irregular, ` +
    `${findings.length} case(s) in total.`
);
console.log("  Read the forms above before acting on them: the detector is a substring test.\n");
