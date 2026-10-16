import type { AnkiProtobufCodec, AnkiProtobufObject } from "./AnkiProtobuf";
import type { AnkiDatabase, SqlValue } from "./AnkiSqlite";

/* A neutral, plain-data view of an Anki collection, whichever schema it was stored in:
- schema 18 (Anki 2.1.50+): notetypes/decks/deck_config tables with protobuf config blobs;
- schema 11 (older Anki, and many shared decks): JSON blobs in the col table.
Everything downstream (the import mapping) reads only this shape. Ids stay strings, because
Anki's field and template ids are int64 and do not fit a JS number. */

export type AnkiField = { configId: string | null; description: string; name: string; ord: number };
export type AnkiTemplate = { answerFormat: string; configId: string | null; name: string; ord: number; questionFormat: string };

export type AnkiNotetype = {
    css: string;
    fields: AnkiField[];
    id: string;
    /* 0 standard, 1 cloze. Image occlusion notetypes are cloze notetypes. */
    kind: number;
    name: string;
    sortFieldIndex: number;
    templates: AnkiTemplate[];
};

export type AnkiDeck = { configId: string; description: string; id: string; isFiltered: boolean; name: string };

export type AnkiDeckConfig = {
    desiredRetention: number;
    fsrsParameters: number[];
    id: string;
    learnSteps: number[];
    maximumInterval: number;
    name: string;
    newPerDay: number;
    relearnSteps: number[];
    reviewsPerDay: number;
};

export type AnkiNoteRow = { flds: string; guid: string; id: number; mid: number; mod: number; tags: string };

export type AnkiCardRow = {
    data: string; did: number; due: number; factor: number; flags: number; id: number; ivl: number; lapses: number;
    left: number; nid: number; odid: number; odue: number; ord: number; queue: number; reps: number; type: number;
};

export type AnkiRevlogRow = { cid: number; ease: number; factor: number; id: number; ivl: number; lastIvl: number; time: number; type: number };

export type AnkiCollection = {
    cards: AnkiCardRow[];
    /* Collection creation, in seconds. Review due dates are day numbers counted from it. */
    creationSeconds: number;
    deckConfigs: AnkiDeckConfig[];
    decks: AnkiDeck[];
    notes: AnkiNoteRow[];
    notetypes: AnkiNotetype[];
    revlog: AnkiRevlogRow[];
    rolloverHour: number;
    schemaVersion: number;
};

const textDecoder = new TextDecoder();

function asNumber(value: SqlValue | undefined): number {
    if (typeof value === "bigint") {
        return Number(value);
    }

    return typeof value === "number" ? value : Number(value ?? 0);
}

function asText(value: SqlValue | undefined): string {
    if (value instanceof Uint8Array) {
        return textDecoder.decode(value);
    }

    return value === null || value === undefined ? "" : String(value);
}

function asBytes(value: SqlValue | undefined): Uint8Array | null {
    return value instanceof Uint8Array ? value : null;
}

function readConfigValue(database: AnkiDatabase, key: string): unknown {
    if (!database.hasTable("config")) {
        return undefined;
    }

    const value = database.scalar("select val from config where KEY = ?", [key]);

    if (value === undefined) {
        return undefined;
    }

    try {
        return JSON.parse(asText(value));
    } catch {
        return undefined;
    }
}

function numberList(value: unknown): number[] {
    return Array.isArray(value) ? value.map(Number).filter((item) => Number.isFinite(item)) : [];
}

function stringOrNull(value: unknown): string | null {
    return value === undefined || value === null || value === "" || value === "0" ? null : String(value);
}

/* ---------------- schema 18 ---------------- */

function readModernNotetypes(database: AnkiDatabase, codec: AnkiProtobufCodec): AnkiNotetype[] {
    return database.all("select id, name, config from notetypes").map((row) => {
        const id = asText(row.id);
        const config = codec.decode("notetypeConfig", asBytes(row.config));

        return {
            css: String(config.css ?? ""),
            fields: database.all("select ord, name, config from fields where ntid = ? order by ord", [row.id]).map((field) => {
                const fieldConfig = codec.decode("fieldConfig", asBytes(field.config));

                return { configId: stringOrNull(fieldConfig.id), description: String(fieldConfig.description ?? ""), name: asText(field.name), ord: asNumber(field.ord) };
            }),
            id,
            kind: Number(config.kind ?? 0),
            name: asText(row.name),
            sortFieldIndex: Number(config.sort_field_idx ?? 0),
            templates: database.all("select ord, name, config from templates where ntid = ? order by ord", [row.id]).map((template) => {
                const templateConfig = codec.decode("templateConfig", asBytes(template.config));

                return {
                    answerFormat: String(templateConfig.a_format ?? ""),
                    configId: stringOrNull(templateConfig.id),
                    name: asText(template.name),
                    ord: asNumber(template.ord),
                    questionFormat: String(templateConfig.q_format ?? ""),
                };
            }),
        };
    });
}

function readModernDecks(database: AnkiDatabase, codec: AnkiProtobufCodec): AnkiDeck[] {
    return database.all("select id, name, kind from decks").map((row) => {
        const kind = codec.decode("deckKind", asBytes(row.kind));
        const normal = kind.normal as AnkiProtobufObject | undefined;

        return {
            configId: normal ? String(normal.config_id ?? "1") : "1",
            description: normal ? String(normal.description ?? "") : "",
            id: asText(row.id),
            isFiltered: Boolean(kind.filtered),
            name: asText(row.name).split("\x1f").join("::"),
        };
    });
}

function readModernDeckConfigs(database: AnkiDatabase, codec: AnkiProtobufCodec): AnkiDeckConfig[] {
    return database.all("select id, name, config from deck_config").map((row) => {
        const config = codec.decode("deckConfig", asBytes(row.config));
        const parameters6 = numberList(config.fsrs_params_6);
        const parameters5 = numberList(config.fsrs_params_5);

        return {
            desiredRetention: Number(config.desired_retention || 0.9),
            fsrsParameters: parameters6.length ? parameters6 : parameters5,
            id: asText(row.id),
            learnSteps: numberList(config.learn_steps),
            maximumInterval: Number(config.maximum_review_interval || 36500),
            name: asText(row.name),
            newPerDay: Number(config.new_per_day ?? 20),
            relearnSteps: numberList(config.relearn_steps),
            reviewsPerDay: Number(config.reviews_per_day ?? 200),
        };
    });
}

/* ---------------- schema 11 ---------------- */

type LegacyField = { name?: string; ord?: number; description?: string; id?: number | string };
type LegacyTemplate = { name?: string; ord?: number; qfmt?: string; afmt?: string; id?: number | string };
type LegacyNotetype = { id: number | string; name: string; type?: number; css?: string; sortf?: number; flds?: LegacyField[]; tmpls?: LegacyTemplate[] };
type LegacyDeck = { id: number | string; name: string; dyn?: number; conf?: number | string; desc?: string };
type LegacyDeckConfig = {
    id: number | string; name: string;
    new?: { delays?: number[]; perDay?: number };
    rev?: { perDay?: number; maxIvl?: number };
    lapse?: { delays?: number[] };
};

function parseJsonObject<T>(text: string): Record<string, T> {
    try {
        return JSON.parse(text || "{}") as Record<string, T>;
    } catch {
        return {};
    }
}

function readLegacyStructure(database: AnkiDatabase): Pick<AnkiCollection, "deckConfigs" | "decks" | "notetypes"> {
    const row = database.all("select models, decks, dconf from col")[0] ?? {};
    const notetypes = Object.values(parseJsonObject<LegacyNotetype>(asText(row.models))).map((model) => ({
        css: model.css ?? "",
        fields: [...(model.flds ?? [])].sort((a, b) => (a.ord ?? 0) - (b.ord ?? 0)).map((field, index) => ({
            configId: stringOrNull(field.id), description: field.description ?? "", name: field.name ?? `Field ${index + 1}`, ord: index,
        })),
        id: String(model.id),
        kind: model.type === 1 ? 1 : 0,
        name: model.name,
        sortFieldIndex: model.sortf ?? 0,
        templates: [...(model.tmpls ?? [])].sort((a, b) => (a.ord ?? 0) - (b.ord ?? 0)).map((template, index) => ({
            answerFormat: template.afmt ?? "", configId: stringOrNull(template.id), name: template.name ?? `Card ${index + 1}`, ord: index, questionFormat: template.qfmt ?? "",
        })),
    }));
    const decks = Object.values(parseJsonObject<LegacyDeck>(asText(row.decks))).map((deck) => ({
        configId: String(deck.conf ?? "1"), description: deck.desc ?? "", id: String(deck.id), isFiltered: Boolean(deck.dyn), name: deck.name,
    }));
    const deckConfigs = Object.values(parseJsonObject<LegacyDeckConfig>(asText(row.dconf))).map((config) => ({
        desiredRetention: 0.9,
        fsrsParameters: [],
        id: String(config.id),
        learnSteps: config.new?.delays ?? [1, 10],
        maximumInterval: config.rev?.maxIvl ?? 36500,
        name: config.name,
        newPerDay: config.new?.perDay ?? 20,
        relearnSteps: config.lapse?.delays ?? [10],
        reviewsPerDay: config.rev?.perDay ?? 200,
    }));

    return { deckConfigs, decks, notetypes };
}

/* ---------------- entry point ---------------- */

export function readAnkiCollection(database: AnkiDatabase, codec: AnkiProtobufCodec): AnkiCollection {
    const header = database.all("select ver, crt from col")[0] ?? {};
    const schemaVersion = asNumber(header.ver);
    const isModern = schemaVersion >= 15 && database.hasTable("notetypes");
    const structure = isModern
        ? { deckConfigs: readModernDeckConfigs(database, codec), decks: readModernDecks(database, codec), notetypes: readModernNotetypes(database, codec) }
        : readLegacyStructure(database);
    const legacyConf = isModern ? {} : parseJsonObject<unknown>(asText(database.scalar("select conf from col")));
    const rollover = isModern ? readConfigValue(database, "rollover") : legacyConf.rollover;

    return {
        ...structure,
        cards: database.all("select id, nid, did, ord, type, queue, due, ivl, factor, reps, lapses, left, odue, odid, flags, data from cards").map((row) => ({
            data: asText(row.data), did: asNumber(row.did), due: asNumber(row.due), factor: asNumber(row.factor), flags: asNumber(row.flags),
            id: asNumber(row.id), ivl: asNumber(row.ivl), lapses: asNumber(row.lapses), left: asNumber(row.left), nid: asNumber(row.nid),
            odid: asNumber(row.odid), odue: asNumber(row.odue), ord: asNumber(row.ord), queue: asNumber(row.queue), reps: asNumber(row.reps), type: asNumber(row.type),
        })),
        creationSeconds: asNumber(header.crt),
        notes: database.all("select id, guid, mid, mod, tags, flds from notes").map((row) => ({
            flds: asText(row.flds), guid: asText(row.guid), id: asNumber(row.id), mid: asNumber(row.mid), mod: asNumber(row.mod), tags: asText(row.tags),
        })),
        revlog: database.all("select id, cid, ease, ivl, lastIvl, factor, time, type from revlog order by id").map((row) => ({
            cid: asNumber(row.cid), ease: asNumber(row.ease), factor: asNumber(row.factor), id: asNumber(row.id), ivl: asNumber(row.ivl),
            lastIvl: asNumber(row.lastIvl), time: asNumber(row.time), type: asNumber(row.type),
        })),
        rolloverHour: typeof rollover === "number" ? rollover : 4,
        schemaVersion,
    };
}
