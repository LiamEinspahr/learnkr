import protobuf from "protobufjs";
import Long from "long";

/* Anki stores notetype, field, template, deck and deck-option settings as protobuf blobs inside
its SQLite file (schema 18), and describes package contents with two small protobuf messages.

anki-protos.json is the protobuf schema of Anki 25.09.4 — the FileDescriptorSet that the REA
analysis of the installed Anki extracted from its compiled _pb2 modules, converted for protobufjs.
It is loaded on first use only, so the rest of the app does not pay for it. */

protobuf.util.Long = Long;
protobuf.configure();

const TYPE_NAMES = {
    deckCommon: "anki.decks.Deck.Common",
    deckConfig: "anki.deck_config.DeckConfig.Config",
    deckKind: "anki.decks.Deck.KindContainer",
    fieldConfig: "anki.notetypes.Notetype.Field.Config",
    mediaEntries: "anki.import_export.MediaEntries",
    notetypeConfig: "anki.notetypes.Notetype.Config",
    packageMetadata: "anki.import_export.PackageMetadata",
    templateConfig: "anki.notetypes.Notetype.Template.Config",
} as const;

export type AnkiProtobufKind = keyof typeof TYPE_NAMES;

/* Plain-object view of a decoded message: snake_case field names, int64 as strings. */
export type AnkiProtobufObject = Record<string, unknown>;

export type AnkiProtobufCodec = {
    decode: (kind: AnkiProtobufKind, bytes: Uint8Array | null | undefined) => AnkiProtobufObject;
    encode: (kind: AnkiProtobufKind, value: AnkiProtobufObject) => Uint8Array;
};

let codecPromise: Promise<AnkiProtobufCodec> | null = null;

const TO_OBJECT_OPTIONS = { arrays: true, bytes: Array, defaults: true, enums: Number, longs: String, oneofs: true };

/* Drops nulls before encoding; protobufjs would otherwise reject a null optional field. */
function withoutNulls(value: unknown): unknown {
    if (Array.isArray(value)) {
        return value.map(withoutNulls);
    }

    if (value && typeof value === "object" && !(value instanceof Uint8Array)) {
        return Object.fromEntries(
            Object.entries(value as Record<string, unknown>)
                .filter(([, item]) => item !== null && item !== undefined)
                .map(([key, item]) => [key, withoutNulls(item)])
        );
    }

    return value;
}

export function loadAnkiProtobufCodec(): Promise<AnkiProtobufCodec> {
    codecPromise ??= import("./anki-protos.json").then((module) => {
        const root = protobuf.Root.fromJSON(module.default as protobuf.INamespace);
        const types = Object.fromEntries(
            Object.entries(TYPE_NAMES).map(([kind, name]) => [kind, root.lookupType(name)])
        ) as Record<AnkiProtobufKind, protobuf.Type>;

        return {
            decode: (kind, bytes) => {
                const type = types[kind];
                const message = bytes && bytes.length > 0 ? type.decode(bytes) : type.create({});

                return type.toObject(message, TO_OBJECT_OPTIONS) as AnkiProtobufObject;
            },
            encode: (kind, value) => {
                const type = types[kind];

                return type.encode(type.fromObject(withoutNulls(value) as Record<string, unknown>)).finish();
            },
        };
    });

    return codecPromise;
}
