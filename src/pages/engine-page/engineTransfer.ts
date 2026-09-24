import {
    deserializeEngineConfig,
    serializeEngineConfig,
    type EngineConfigPayload,
    type EngineConfigSections,
} from "../../services/engineService";

/* Import and export of the engine config, as pure functions over the serialized document.

Two decisions shape everything here.

The transfer format IS the stored document shape, not a second format. A file is the Firestore
document with the unselected keys left out and a small header added, which means a full export
is a restorable backup, an older backup imports through the same migration tiers as a load, and
adding an engine field needs no edit in this file.

An id that already exists always wins. Nothing an import does can overwrite or delete: a record
whose id is already present is dropped and reported. That makes an import safe to run against a
live config with a 600 ms autosave and no undo, at the cost of not being able to update an
existing record from a file — delete it in the editor first, then import. */

export const TRANSFER_FILE_STAMP = "learnkrEngineTransfer";
export const TRANSFER_FILE_VERSION = 1;

export type EngineTransferFile = EngineConfigSections & {
    learnkrEngineTransfer?: number;
    exportedAt?: string;
    sections?: string[];
};

/* Four storage shapes hide behind one checkbox list. Records are arrays keyed by id; values are
a flat string list; variantGroups is a map of group to its values; and configList is one named
list inside the single configLists map, which is why Tags and Slot Roles are siblings rather
than top-level keys. */
export type TransferSectionKind = "records" | "values" | "variantGroups" | "configList";

export type TransferSection = {
    id: string;
    label: string;
    kind: TransferSectionKind;
    documentKey: string;
    /* Only set for configList: which list inside configLists. */
    listName?: string;
};

const recordSectionLabels: ReadonlyArray<readonly [string, string]> = [
    ["patterns", "Patterns"],
    ["morphemes", "Morphemes"],
    ["alterationDefinitions", "Alteration Rules"],
    ["generationProfiles", "Generation Profiles"],
    ["patternTemplates", "Pattern Templates"],
    ["constructionTemplates", "Construction Templates"],
    ["morphemeTemplates", "Morpheme Templates"],
    ["alterationTemplates", "Alteration Templates"],
];

/* configLists holds open keys, so an unrecognized list still gets a section under its raw name
rather than being silently dropped from both sides of the transfer. */
const configListLabels: Record<string, string> = {
    morphemeCategories: "Morpheme Categories",
    slotRoles: "Slot Roles",
    constructionTypes: "Construction Types",
    numericCategories: "Numeric Categories",
    tags: "Tags",
};

export function listTransferSections(...sources: EngineConfigSections[]): TransferSection[] {
    const sections: TransferSection[] = recordSectionLabels.map(([id, label]) => ({
        id,
        label,
        kind: "records" as const,
        documentKey: id,
    }));

    sections.push({
        id: "naturalnessTags",
        label: "Naturalness Tags",
        kind: "values",
        documentKey: "naturalnessTags",
    });
    sections.push({
        id: "variantGroups",
        label: "Variant Groups",
        kind: "variantGroups",
        documentKey: "variantGroups",
    });

    const listNames = new Set<string>();

    for (const source of sources) {
        for (const listName of Object.keys(source.configLists ?? {})) {
            listNames.add(listName);
        }
    }

    for (const listName of [...listNames].sort()) {
        sections.push({
            id: `configLists.${listName}`,
            label: configListLabels[listName] ?? listName,
            kind: "configList",
            documentKey: "configLists",
            listName,
        });
    }

    return sections;
}

type IdentifiedRecord = { id?: unknown };

function readRecords(sections: EngineConfigSections, documentKey: string): IdentifiedRecord[] {
    const value = (sections as Record<string, unknown>)[documentKey];

    return Array.isArray(value) ? (value as IdentifiedRecord[]) : [];
}

function readValues(sections: EngineConfigSections, documentKey: string): string[] {
    const value = (sections as Record<string, unknown>)[documentKey];

    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function readVariantGroups(sections: EngineConfigSections): Record<string, string[]> {
    const groups = sections.variantGroups;

    if (groups === undefined || groups === null || typeof groups !== "object") {
        return {};
    }

    return Object.fromEntries(
        Object.entries(groups)
            .filter(([, values]) => Array.isArray(values))
            .map(([group, values]) => [group, (values as string[]).filter((value) => typeof value === "string")])
    );
}

function readConfigList(sections: EngineConfigSections, listName: string): string[] {
    const values = (sections.configLists ?? {})[listName];

    return Array.isArray(values) ? values.filter((value): value is string => typeof value === "string") : [];
}

function getRecordId(record: IdentifiedRecord): string {
    return typeof record.id === "string" ? record.id : "";
}

function uniqueSorted(values: string[]): string[] {
    return [...new Set(values.map((value) => value.trim()).filter(Boolean))].sort();
}

/* What a section holds in a given document, used both for the export checkbox counts and for
working out which sections a dropped file actually carries. */
export function countSectionItems(sections: EngineConfigSections, section: TransferSection): number {
    switch (section.kind) {
        case "records":
            return readRecords(sections, section.documentKey).length;
        case "values":
            return readValues(sections, section.documentKey).length;
        case "variantGroups":
            return Object.keys(readVariantGroups(sections)).length;
        case "configList":
            return readConfigList(sections, section.listName ?? "").length;
    }
}

/* ------------------------------------------------------------------ export */

export function buildTransferFile(
    payload: EngineConfigPayload,
    selectedSectionIds: string[]
): EngineTransferFile {
    const document = serializeEngineConfig(payload);
    const selected = new Set(selectedSectionIds);
    const file: EngineTransferFile = {
        [TRANSFER_FILE_STAMP]: TRANSFER_FILE_VERSION,
        exportedAt: new Date().toISOString(),
        sections: [],
    };

    for (const section of listTransferSections(document)) {
        if (!selected.has(section.id)) continue;

        file.sections?.push(section.id);

        switch (section.kind) {
            case "records":
                (file as Record<string, unknown>)[section.documentKey] =
                    readRecords(document, section.documentKey);
                break;
            case "values":
                (file as Record<string, unknown>)[section.documentKey] =
                    readValues(document, section.documentKey);
                break;
            case "variantGroups":
                file.variantGroups = readVariantGroups(document);
                break;
            case "configList":
                file.configLists = {
                    ...file.configLists,
                    [section.listName ?? ""]: readConfigList(document, section.listName ?? ""),
                };
                break;
        }
    }

    return file;
}

export function stringifyTransferFile(file: EngineTransferFile): string {
    return JSON.stringify(file, null, 2);
}

export function buildTransferFileName(): string {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");

    return `learnkr-engine-${stamp}.json`;
}

/* ------------------------------------------------------------------ parse */

export type TransferParseResult =
    | { ok: true; file: EngineTransferFile; sections: TransferSection[] }
    | { ok: false; error: string };

/* A file's sections are read off the keys it actually carries rather than off the header, so a
raw Firestore backup taken before this feature existed — no stamp, no sections list — imports
exactly like one written by the export button. */
export function parseTransferFile(text: string): TransferParseResult {
    if (text.trim() === "") {
        return { ok: false, error: "Nothing to import yet — drop a .json file onto the panel." };
    }

    let parsed: unknown;

    try {
        parsed = JSON.parse(text);
    } catch {
        return { ok: false, error: "That file is not valid JSON." };
    }

    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
        return { ok: false, error: "Expected a JSON object holding engine sections." };
    }

    const file = parsed as EngineTransferFile;
    const sections = listTransferSections(file).filter(
        (section) => countSectionItems(file, section) > 0
    );

    if (sections.length === 0) {
        return {
            ok: false,
            error: "No engine sections found in that file. Expected at least one of: patterns, morphemes, alterationDefinitions, generationProfiles, templates, naturalnessTags, variantGroups, configLists.",
        };
    }

    return { ok: true, file, sections };
}

/* ------------------------------------------------------------------ import */

export type ImportSectionReport = {
    id: string;
    label: string;
    incoming: number;
    added: string[];
    skipped: string[];
};

export type DanglingReference = {
    source: string;
    field: string;
    missing: string;
};

export type ImportPlan = {
    sections: ImportSectionReport[];
    addedCount: number;
    skippedCount: number;
    dangling: DanglingReference[];
    /* The config the Apply button commits. Computed here so applying is a hand-off, not a
    second merge that could disagree with the report the user just read. */
    result: EngineConfigPayload;
};

export function planImport(
    current: EngineConfigPayload,
    file: EngineTransferFile,
    selectedSectionIds: string[]
): ImportPlan {
    const document = serializeEngineConfig(current);
    const merged: EngineConfigSections = { ...document };
    const selected = new Set(selectedSectionIds);
    const reports: ImportSectionReport[] = [];
    const addedIdsBySection = new Map<string, Set<string>>();

    for (const section of listTransferSections(document, file)) {
        if (!selected.has(section.id)) continue;
        if (countSectionItems(file, section) === 0) continue;

        const added: string[] = [];
        const skipped: string[] = [];

        switch (section.kind) {
            case "records": {
                const existing = readRecords(document, section.documentKey);
                const incoming = readRecords(file, section.documentKey);
                const knownIds = new Set(existing.map(getRecordId));
                const appended: IdentifiedRecord[] = [];

                for (const record of incoming) {
                    const id = getRecordId(record);

                    if (id === "") {
                        skipped.push("(record with no id)");
                        continue;
                    }

                    /* knownIds grows as we go, so a file listing the same id twice contributes
                    it once and reports the duplicate rather than writing it twice. */
                    if (knownIds.has(id)) {
                        skipped.push(id);
                        continue;
                    }

                    knownIds.add(id);
                    appended.push(record);
                    added.push(id);
                }

                /* Assigning nothing when nothing is added is what makes a no-op import a true
                no-op: the list keeps its identity, so autosave has nothing to write back. */
                if (appended.length > 0) {
                    (merged as Record<string, unknown>)[section.documentKey] = [...existing, ...appended];
                }

                break;
            }
            case "values": {
                const existing = readValues(document, section.documentKey);
                const known = new Set(existing);

                for (const value of readValues(file, section.documentKey)) {
                    if (value.trim() === "") continue;

                    if (known.has(value)) {
                        skipped.push(value);
                        continue;
                    }

                    known.add(value);
                    added.push(value);
                }

                /* uniqueSorted reorders, matching what the editor does on every add — but only
                worth paying when the import actually contributes something. */
                if (added.length > 0) {
                    (merged as Record<string, unknown>)[section.documentKey] =
                        uniqueSorted([...existing, ...added]);
                }

                break;
            }
            case "variantGroups": {
                const existing = readVariantGroups(document);
                const next = { ...existing };

                /* The group name is the id. A group already present keeps its own values
                untouched, because adding a value to speechLevel changes what every generation
                can roll — that is a change to make in the editor, not a merge side effect. */
                for (const [group, values] of Object.entries(readVariantGroups(file))) {
                    if (group in existing) {
                        skipped.push(group);
                        continue;
                    }

                    next[group] = uniqueSorted(values);
                    added.push(group);
                }

                if (added.length > 0) {
                    merged.variantGroups = next;
                }

                break;
            }
            case "configList": {
                const listName = section.listName ?? "";
                const existing = readConfigList(document, listName);
                const known = new Set(existing);

                for (const value of readConfigList(file, listName)) {
                    if (value.trim() === "") continue;

                    if (known.has(value)) {
                        skipped.push(value);
                        continue;
                    }

                    known.add(value);
                    added.push(value);
                }

                if (added.length > 0) {
                    merged.configLists = {
                        ...merged.configLists,
                        [listName]: uniqueSorted([...existing, ...added]),
                    };
                }

                break;
            }
        }

        addedIdsBySection.set(section.id, new Set(added));
        reports.push({
            id: section.id,
            label: section.label,
            incoming: countSectionItems(file, section),
            added,
            skipped,
        });
    }

    const result = deserializeEngineConfig(merged);

    return {
        sections: reports,
        addedCount: reports.reduce((total, report) => total + report.added.length, 0),
        skippedCount: reports.reduce((total, report) => total + report.skipped.length, 0),
        dangling: findDanglingReferences(result, addedIdsBySection),
        result,
    };
}

/* Everything in the engine points at everything else by id, so importing patterns without the
morphemes they name leaves slots that can never resolve. This walks only the records the import
would add — reporting pre-existing gaps would bury the answer to "what will this file do" — and
checks each id-shaped field against the config as it will be after the merge. */
function findDanglingReferences(
    result: EngineConfigPayload,
    addedIdsBySection: Map<string, Set<string>>
): DanglingReference[] {
    const dangling: DanglingReference[] = [];
    const morphemeIds = new Set(result.morphemes.map((morpheme) => morpheme.getId()));
    const alterationIds = new Set(result.alterationDefinitions.map((definition) => definition.id));
    const patternTemplateIds = new Set(result.patternTemplates.map((template) => template.getId()));
    const alterationTemplateIds = new Set(result.alterationTemplates.map((template) => template.getId()));
    const morphemeTemplateIds = new Set(result.morphemeTemplates.map((template) => template.getId()));
    const naturalnessTags = new Set(result.naturalnessTags);
    const categories = new Set(result.configLists.morphemeCategories ?? []);
    const slotRoles = new Set(result.configLists.slotRoles ?? []);
    const constructionTypes = new Set(result.configLists.constructionTypes ?? []);
    const tags = new Set(result.configLists.tags ?? []);

    function check(source: string, field: string, known: Set<string>, values: (string | null)[]) {
        for (const value of values) {
            if (value === null || value === "") continue;
            if (known.has(value)) continue;

            dangling.push({ source, field, missing: value });
        }
    }

    function wasAdded(sectionId: string, id: string): boolean {
        return addedIdsBySection.get(sectionId)?.has(id) === true;
    }

    for (const pattern of result.patterns) {
        if (!wasAdded("patterns", pattern.getId())) continue;

        const source = `pattern ${pattern.getId()}`;
        const siblingSlotIds = new Set(pattern.getSlots().map((slot) => slot.getId()));

        check(source, "constructionType", constructionTypes, [pattern.getConstructionType()]);
        check(source, "tags", tags, pattern.getTags());
        check(source, "naturalnessTags", naturalnessTags, pattern.getNaturalnessTags());

        for (const slot of pattern.getSlots()) {
            const slotSource = `${source} · slot ${slot.getId()}`;

            check(slotSource, "category", categories, [slot.getCategory()]);
            check(slotSource, "role", slotRoles, [slot.getRole()]);
            check(slotSource, "allowedTags", tags, slot.getAllowedTags());
            check(slotSource, "blockedTags", tags, slot.getBlockedTags());
            check(slotSource, "allowedMorphemeIds", morphemeIds, slot.getAllowedMorphemeIds());
            check(slotSource, "fallbackMorphemeId", morphemeIds, [slot.getFallbackMorphemeId()]);
            check(slotSource, "alterationDefinitionIds", alterationIds, slot.getAlterationDefinitionIds());
            check(slotSource, "linkedSlotId", siblingSlotIds, [slot.getLinkedSlotId()]);
            check(slotSource, "requiresSlotId", siblingSlotIds, [slot.getRequiresSlotId()]);
            check(slotSource, "excludedBySlotId", siblingSlotIds, [slot.getExcludedBySlotId()]);
            check(slotSource, "differentFromSlotId", siblingSlotIds, [slot.getDifferentFromSlotId()]);
        }
    }

    for (const morpheme of result.morphemes) {
        if (!wasAdded("morphemes", morpheme.getId())) continue;

        const source = `morpheme ${morpheme.getKorean() || morpheme.getId()}`;

        check(source, "category", categories, [morpheme.getCategory()]);
        check(source, "tags", tags, morpheme.getTags());
        check(source, "naturalnessTags", naturalnessTags, morpheme.getNaturalnessTags());
    }

    for (const definition of result.alterationDefinitions) {
        if (!wasAdded("alterationDefinitions", definition.id)) continue;

        checkVariantSelection(
            dangling,
            `alteration rule ${definition.id}`,
            result.variantGroups,
            definition.variants ?? {}
        );
    }

    for (const profile of result.generationProfiles) {
        if (!wasAdded("generationProfiles", profile.getId())) continue;

        const source = `generation profile ${profile.getId()}`;

        check(source, "preferredTags", tags, profile.getPreferredTags());
        check(source, "blockedTags", tags, profile.getBlockedTags());
        check(source, "preferredPatternTags", tags, profile.getPreferredPatternTags());
        check(source, "blockedPatternTags", tags, profile.getBlockedPatternTags());
        check(source, "preferredCategories", categories, profile.getPreferredCategories());
        check(source, "blockedCategories", categories, profile.getBlockedCategories());
        check(source, "preferredNaturalnessTags", naturalnessTags, profile.getPreferredNaturalnessTags());
        check(source, "blockedNaturalnessTags", naturalnessTags, profile.getBlockedNaturalnessTags());
        check(source, "preferredConstructionTypes", constructionTypes, profile.getPreferredConstructionTypes());
        check(source, "blockedConstructionTypes", constructionTypes, profile.getBlockedConstructionTypes());

        for (const [group, values] of Object.entries(profile.getVariants())) {
            checkVariantGroupValues(dangling, source, result.variantGroups, group, values);
        }
    }

    for (const template of result.patternTemplates) {
        if (!wasAdded("patternTemplates", template.getId())) continue;

        const source = `pattern template ${template.getId()}`;

        check(source, "constructionType", constructionTypes, [template.getConstructionType()]);
        check(source, "suggestedAlterationDefinitionIds", alterationIds, template.getSuggestedAlterationDefinitionIds());
        check(source, "defaultTags", tags, template.getDefaultTags());
        check(source, "defaultNaturalnessTags", naturalnessTags, template.getDefaultNaturalnessTags());
    }

    for (const template of result.constructionTemplates) {
        if (!wasAdded("constructionTemplates", template.getId())) continue;

        const source = `construction template ${template.getId()}`;

        check(source, "constructionType", constructionTypes, [template.getConstructionType()]);
        check(source, "patternTemplateIds", patternTemplateIds, template.getPatternTemplateIds());
        check(source, "alterationTemplateIds", alterationTemplateIds, template.getAlterationTemplateIds());
        check(source, "morphemeTemplateIds", morphemeTemplateIds, template.getMorphemeTemplateIds());
        check(source, "requiredSlotRoles", slotRoles, template.getRequiredSlotRoles());
        check(source, "defaultPatternTags", tags, template.getDefaultPatternTags());
        check(source, "defaultNaturalnessTags", naturalnessTags, template.getDefaultNaturalnessTags());
    }

    for (const template of result.morphemeTemplates) {
        if (!wasAdded("morphemeTemplates", template.getId())) continue;

        const source = `morpheme template ${template.getId()}`;

        check(source, "category", categories, [template.getCategory()]);
        check(source, "suggestedSlotRoles", slotRoles, template.getSuggestedSlotRoles());
        check(source, "defaultTags", tags, template.getDefaultTags());
        check(source, "defaultNaturalnessTags", naturalnessTags, template.getDefaultNaturalnessTags());
    }

    return dangling;
}

/* A variant selection names a group and one value in it. Both halves can be missing, and they
fail differently: an unknown group means the rule never fires, an unknown value means it never
matches a roll. */
function checkVariantSelection(
    dangling: DanglingReference[],
    source: string,
    variantGroups: Record<string, string[]>,
    selection: Record<string, string>
) {
    for (const [group, value] of Object.entries(selection)) {
        checkVariantGroupValues(dangling, source, variantGroups, group, [value]);
    }
}

function checkVariantGroupValues(
    dangling: DanglingReference[],
    source: string,
    variantGroups: Record<string, string[]>,
    group: string,
    values: string[]
) {
    const known = variantGroups[group];

    if (known === undefined) {
        dangling.push({ source, field: "variants", missing: `group ${group}` });
        return;
    }

    for (const value of values) {
        if (value === "" || known.includes(value)) continue;

        dangling.push({ source, field: `variants · ${group}`, missing: value });
    }
}
