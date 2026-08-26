/* A generation decides one value per variant group before any slot resolves, and everything
downstream reads that decision rather than rolling for itself. That is what keeps a sentence
internally consistent: the pronoun and the ending both read speechLevel, so 저는 … 먹어 cannot
happen.

Groups are open strings rather than a fixed pair of fields. Two hardcoded axes is precisely the
shape that made EngineSemanticFrame and EngineRegisterProfile impossible to extend — a third
axis meant a third class. Here a third axis means data. */
export type EngineVariantSelection = Record<string, string>;

export type EngineVariantOptions = Record<string, string[]>;

export const SPEECH_LEVEL_GROUP = "speechLevel";
export const TENSE_GROUP = "tense";

/* Endings must land after the constructions they attach to, so a group carries a rank rather
than relying on the order a slot happens to list its definitions in. Anything unlisted sorts
last. */
const GROUP_ORDER: Record<string, number> = {
    construction: 10,
    [TENSE_GROUP]: 20,
    [SPEECH_LEVEL_GROUP]: 20,
};

export function getVariantGroupOrder(group: string): number {
    return GROUP_ORDER[group] ?? 100;
}

/* The key a pattern uses to name an alternative English rendering, written "tense:past". The
group is spelled out because a bare value would be ambiguous the moment two groups share one. */
export function buildVariantKey(group: string, value: string): string {
    return `${group}:${value}`;
}

/* Reads a definition's axes, folding in the single `register` field that predates the map. Doing
it here means both the shipped defaults and a stored config are understood without either being
rewritten first. */
export function getDefinitionVariants(
    definition: { variants?: EngineVariantSelection; register?: string }
): EngineVariantSelection | undefined {
    if (definition.variants !== undefined) {
        return definition.variants;
    }

    return definition.register === undefined
        ? undefined
        : { [SPEECH_LEVEL_GROUP]: definition.register };
}

/* Does this definition belong in a sentence that rolled these values? A definition claiming no
group is unconditional — particles, attributives, anything that is not an ending. */
export function doesDefinitionMatchSelection(
    definition: { variants?: EngineVariantSelection; register?: string },
    selection: EngineVariantSelection
): boolean {
    const variants = getDefinitionVariants(definition);

    if (variants === undefined) {
        return true;
    }

    /* Only the groups this generation actually rolled are tested. A profile that varies tense
    but says nothing about speech level is not asking for a sentence with no speech level — it is
    declining to constrain one, so a polite past ending still qualifies as a past ending. Testing
    every group a definition claims would leave the slot with nothing to apply and hand back an
    unconjugated 피곤하다. */
    return Object.entries(variants).every(([group, value]) =>
        selection[group] === undefined || selection[group] === value
    );
}

export function getDefinitionGroups(
    definition: { variants?: EngineVariantSelection; register?: string }
): string[] {
    return Object.keys(getDefinitionVariants(definition) ?? {});
}
