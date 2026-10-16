import type { AnkiExport } from "./AnkiExportMapping";
import { loadAnkiProtobufCodec } from "./AnkiProtobuf";
import type { AnkiProtobufObject } from "./AnkiProtobuf";
import { openAnkiDatabase } from "./AnkiSqlite";
import { writeZip } from "./AnkiZip";
import type { ZipFile } from "./AnkiZip";
import { encodeZstdUncompressed } from "./AnkiZstd";

/* Writes an AnkiExport as a modern .apkg (package version 3): a schema-18 collection, zstd framed,
plus media. The DDL below is the exact schema REA/SQLite inspection read from a collection written
by Anki 25.09.4. Verified by importing the result with Anki's own backend. */

const SCHEMA_SQL = `
CREATE TABLE col (id integer PRIMARY KEY, crt integer NOT NULL, mod integer NOT NULL, scm integer NOT NULL, ver integer NOT NULL, dty integer NOT NULL, usn integer NOT NULL, ls integer NOT NULL, conf text NOT NULL, models text NOT NULL, decks text NOT NULL, dconf text NOT NULL, tags text NOT NULL);
CREATE TABLE notes (id integer PRIMARY KEY, guid text NOT NULL, mid integer NOT NULL, mod integer NOT NULL, usn integer NOT NULL, tags text NOT NULL, flds text NOT NULL, sfld integer NOT NULL, csum integer NOT NULL, flags integer NOT NULL, data text NOT NULL);
CREATE TABLE cards (id integer PRIMARY KEY, nid integer NOT NULL, did integer NOT NULL, ord integer NOT NULL, mod integer NOT NULL, usn integer NOT NULL, type integer NOT NULL, queue integer NOT NULL, due integer NOT NULL, ivl integer NOT NULL, factor integer NOT NULL, reps integer NOT NULL, lapses integer NOT NULL, left integer NOT NULL, odue integer NOT NULL, odid integer NOT NULL, flags integer NOT NULL, data text NOT NULL);
CREATE TABLE revlog (id integer PRIMARY KEY, cid integer NOT NULL, usn integer NOT NULL, ease integer NOT NULL, ivl integer NOT NULL, lastIvl integer NOT NULL, factor integer NOT NULL, time integer NOT NULL, type integer NOT NULL);
CREATE TABLE deck_config (id integer PRIMARY KEY NOT NULL, name text NOT NULL COLLATE unicase, mtime_secs integer NOT NULL, usn integer NOT NULL, config blob NOT NULL);
CREATE TABLE config (KEY text NOT NULL PRIMARY KEY, usn integer NOT NULL, mtime_secs integer NOT NULL, val blob NOT NULL) without rowid;
CREATE TABLE fields (ntid integer NOT NULL, ord integer NOT NULL, name text NOT NULL COLLATE unicase, config blob NOT NULL, PRIMARY KEY (ntid, ord)) without rowid;
CREATE TABLE templates (ntid integer NOT NULL, ord integer NOT NULL, name text NOT NULL COLLATE unicase, mtime_secs integer NOT NULL, usn integer NOT NULL, config blob NOT NULL, PRIMARY KEY (ntid, ord)) without rowid;
CREATE TABLE notetypes (id integer NOT NULL PRIMARY KEY, name text NOT NULL COLLATE unicase, mtime_secs integer NOT NULL, usn integer NOT NULL, config blob NOT NULL);
CREATE TABLE decks (id integer PRIMARY KEY NOT NULL, name text NOT NULL COLLATE unicase, mtime_secs integer NOT NULL, usn integer NOT NULL, common blob NOT NULL, kind blob NOT NULL);
CREATE TABLE tags (tag text NOT NULL PRIMARY KEY COLLATE unicase, usn integer NOT NULL, collapsed boolean NOT NULL, config blob NULL) without rowid;
CREATE TABLE graves (oid integer NOT NULL, type integer NOT NULL, usn integer NOT NULL, PRIMARY KEY (oid, type)) WITHOUT ROWID;
CREATE INDEX ix_notes_usn ON notes (usn);
CREATE INDEX ix_cards_usn ON cards (usn);
CREATE INDEX ix_revlog_usn ON revlog (usn);
CREATE INDEX ix_cards_nid ON cards (nid);
CREATE INDEX ix_cards_sched ON cards (did, queue, due);
CREATE INDEX ix_revlog_cid ON revlog (cid);
CREATE INDEX ix_notes_csum ON notes (csum);
CREATE UNIQUE INDEX idx_fields_name_ntid ON fields (name, ntid);
CREATE UNIQUE INDEX idx_templates_name_ntid ON templates (name, ntid);
CREATE INDEX idx_templates_usn ON templates (usn);
CREATE UNIQUE INDEX idx_notetypes_name ON notetypes (name);
CREATE INDEX idx_notetypes_usn ON notetypes (usn);
CREATE UNIQUE INDEX idx_decks_name ON decks (name);
CREATE INDEX idx_notes_mid ON notes (mid);
CREATE INDEX idx_cards_odid ON cards (odid) WHERE odid != 0;
CREATE INDEX idx_graves_pending ON graves (usn);
`;

const LATEX_PRE = "\\documentclass[12pt]{article}\n\\special{papersize=3in,5in}\n\\usepackage[utf8]{inputenc}\n\\usepackage{amssymb,amsmath}\n\\pagestyle{empty}\n\\setlength{\\parindent}{0in}\n\\begin{document}\n";
const LATEX_POST = "\\end{document}";

/* Anki's own defaults for every deck-option field LearnKR does not model. */
function deckConfigObject(config: AnkiExport["deckConfigs"][number]): AnkiProtobufObject {
    return {
        bury_interday_learning: false, bury_new: false, bury_reviews: false, cap_answer_time_to_secs: 60,
        desired_retention: config.desiredRetention, easy_days_percentages: [1, 1, 1, 1, 1, 1, 1], easy_multiplier: 1.3,
        fsrs_params_6: config.fsrsParameters.length === 21 ? config.fsrsParameters : [], graduating_interval_easy: 4,
        graduating_interval_good: 1, hard_multiplier: 1.2, historical_retention: 0.9, initial_ease: 2.5, interval_multiplier: 1,
        lapse_multiplier: 0, leech_action: 1, leech_threshold: 8, learn_steps: config.learnSteps,
        maximum_review_interval: config.maximumInterval, minimum_lapse_interval: 1, new_per_day: config.newPerDay,
        relearn_steps: config.relearnSteps, reviews_per_day: config.reviewsPerDay, wait_for_audio: true,
    };
}

async function fieldChecksum(text: string): Promise<number> {
    const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(text));
    const bytes = new Uint8Array(digest);

    return ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0;
}

async function sha1Bytes(bytes: Uint8Array): Promise<number[]> {
    return [...new Uint8Array(await crypto.subtle.digest("SHA-1", bytes as BufferSource))];
}

const textEncoder = new TextEncoder();

export async function writeAnkiPackage(
    data: AnkiExport,
    readMedia: (name: string) => Promise<Uint8Array | null>,
    onProgress?: (message: string) => void
): Promise<{ bytes: Uint8Array; mediaFiles: number; missingMedia: string[] }> {
    const codec = await loadAnkiProtobufCodec();
    const database = await openAnkiDatabase(null);
    const nowMs = Date.now();
    const nowSeconds = Math.floor(nowMs / 1000);

    try {
        onProgress?.("Writing collection…");
        database.run(SCHEMA_SQL);
        database.run("insert into col values (1, ?, ?, ?, 18, 0, 0, 0, '', '', '', '', '')", [data.creationSeconds, nowMs, nowMs]);
        database.run("begin");

        for (const config of data.deckConfigs) {
            database.run("insert into deck_config values (?, ?, ?, 0, ?)", [config.id, config.name, nowSeconds, codec.encode("deckConfig", deckConfigObject(config))]);
        }

        for (const deck of data.decks) {
            database.run("insert into decks values (?, ?, ?, 0, ?, ?)", [
                deck.id,
                deck.name.split("::").join("\x1f"),
                nowSeconds,
                codec.encode("deckCommon", {}),
                codec.encode("deckKind", { normal: { config_id: String(deck.configId), description: deck.description } }),
            ]);
        }

        /* Every Anki collection has a Default deck (id 1), even an empty one. */
        if (!data.decks.some((deck) => deck.id === 1)) {
            database.run("insert into decks values (1, 'Default', 0, 0, ?, ?)", [codec.encode("deckCommon", {}), codec.encode("deckKind", { normal: { config_id: "1" } })]);
        }

        if (!data.deckConfigs.some((config) => config.id === 1)) {
            database.run("insert into deck_config values (1, 'Default', 0, 0, ?)", [codec.encode("deckConfig", deckConfigObject({
                desiredRetention: 0.9, fsrsParameters: [], id: 1, learnSteps: [1, 10], maximumInterval: 36500, name: "Default", newPerDay: 20, relearnSteps: [10], reviewsPerDay: 200,
            }))]);
        }

        for (const notetype of data.notetypes) {
            database.run("insert into notetypes values (?, ?, ?, 0, ?)", [notetype.id, notetype.name, nowSeconds, codec.encode("notetypeConfig", {
                css: notetype.css, kind: notetype.isCloze ? 1 : 0, latex_post: LATEX_POST, latex_pre: LATEX_PRE, latex_svg: false,
                original_stock_kind: 0, reqs: [], sort_field_idx: notetype.sortFieldIndex, target_deck_id_unused: "0",
            })]);

            for (const field of notetype.fields) {
                database.run("insert into fields values (?, ?, ?, ?)", [notetype.id, field.ord, field.name, codec.encode("fieldConfig", {
                    collapsed: false, description: field.description, exclude_from_search: false, font_name: "Arial", font_size: 20,
                    plain_text: false, prevent_deletion: false, rtl: false, sticky: false, ...(field.configId ? { id: field.configId } : {}),
                })]);
            }

            for (const template of notetype.templates) {
                database.run("insert into templates values (?, ?, ?, ?, 0, ?)", [notetype.id, template.ord, template.name, nowSeconds, codec.encode("templateConfig", {
                    a_format: template.answerFormat, a_format_browser: "", browser_font_name: "", browser_font_size: 0,
                    q_format: template.questionFormat, q_format_browser: "", target_deck_id: "0", ...(template.configId ? { id: template.configId } : {}),
                })]);
            }
        }

        const tags = new Set<string>();

        for (const note of data.notes) {
            database.run("insert into notes values (?, ?, ?, ?, 0, ?, ?, ?, ?, 0, '')", [
                note.id, note.guid, note.mid, note.mod, note.tags, note.flds, note.sfld, await fieldChecksum(note.checksumSource),
            ]);
            note.tags.trim().split(/\s+/).filter(Boolean).forEach((tag) => tags.add(tag));
        }

        for (const tag of tags) {
            database.run("insert or ignore into tags values (?, 0, 0, null)", [tag]);
        }

        for (const card of data.cards) {
            database.run("insert into cards values (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)", [
                card.id, card.nid, card.did, card.ord, card.mod, card.type, card.queue, card.due, card.ivl, card.factor,
                card.reps, card.lapses, card.left, card.flags, card.data,
            ]);
        }

        for (const entry of data.revlog) {
            database.run("insert into revlog values (?, ?, 0, ?, ?, ?, ?, ?, ?)", [entry.id, entry.cid, entry.ease, entry.ivl, entry.lastIvl, entry.factor, entry.time, entry.type]);
        }

        const nextPosition = data.cards.filter((card) => card.type === 0).reduce((highest, card) => Math.max(highest, card.due), 0) + 1;
        const config: Record<string, unknown> = {
            activeDecks: [1], addToCur: true, collapseTime: 1200, creationOffset: new Date().getTimezoneOffset(), curDeck: 1,
            dueCounts: true, estTimes: true, fsrs: data.revlog.length > 0, newSpread: 0, nextPos: nextPosition, rollover: 4,
            sched2021: true, schedVer: 2, sortBackwards: false, sortType: "noteFld", timeLim: 0,
        };

        for (const [key, value] of Object.entries(config)) {
            database.run("insert into config values (?, 0, ?, ?)", [key, nowSeconds, textEncoder.encode(JSON.stringify(value))]);
        }

        database.run("commit");

        const collectionBytes = database.exportBytes();
        const files: ZipFile[] = [
            { data: codec.encode("packageMetadata", { version: 3 }), name: "meta", store: true },
            { data: encodeZstdUncompressed(collectionBytes), name: "collection.anki21b" },
        ];
        const entries: AnkiProtobufObject[] = [];
        const missingMedia: string[] = [];

        for (const name of data.mediaNames) {
            onProgress?.(`Adding media ${entries.length + 1} of ${data.mediaNames.length}…`);

            const bytes = await readMedia(name);

            if (!bytes) {
                missingMedia.push(name);
                continue;
            }

            files.push({ data: encodeZstdUncompressed(bytes), name: String(entries.length) });
            entries.push({ name, sha1: await sha1Bytes(bytes), size: bytes.length });
        }

        files.push({ data: encodeZstdUncompressed(codec.encode("mediaEntries", { entries })), name: "media" });
        onProgress?.("Compressing…");

        return { bytes: await writeZip(files), mediaFiles: entries.length, missingMedia };
    } finally {
        database.close();
    }
}
