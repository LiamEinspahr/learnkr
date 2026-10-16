/* Opens Anki's SQLite collection files in memory with the official SQLite WASM build.

Anki's Rust backend registers a custom "unicase" collation, and several tables and unique indexes
(decks.name, notetypes.name, tags.tag, …) depend on it — without it, even counting decks fails.
The WASM build is the only browser SQLite that can register one. Note that its
sqlite3_create_collation() wrapper checks `arguments` inside an arrow function and always fails,
so the _v2 form is used. (Found and verified in the Anki clone.)

Loaded on first use only: the WASM binary is about 1 MB. */

type Sqlite3Module = Awaited<ReturnType<typeof import("@sqlite.org/sqlite-wasm").default>>;

let sqlitePromise: Promise<Sqlite3Module> | null = null;

function loadSqlite(): Promise<Sqlite3Module> {
    sqlitePromise ??= import("@sqlite.org/sqlite-wasm").then((module) => module.default());

    return sqlitePromise;
}

export type SqlValue = string | number | null | Uint8Array | bigint;
export type SqlRow = Record<string, SqlValue>;

export type AnkiDatabase = {
    all: (sql: string, params?: SqlValue[]) => SqlRow[];
    close: () => void;
    exportBytes: () => Uint8Array;
    run: (sql: string, params?: SqlValue[]) => void;
    scalar: (sql: string, params?: SqlValue[]) => SqlValue | undefined;
    hasTable: (name: string) => boolean;
};

const decoder = new TextDecoder();

function unicaseCompare(a: string, b: string): number {
    const x = a.toLowerCase();
    const y = b.toLowerCase();

    return x < y ? -1 : x > y ? 1 : 0;
}

/* bytes: an existing collection, or null for a new empty database. */
export async function openAnkiDatabase(bytes: Uint8Array | null): Promise<AnkiDatabase> {
    const sqlite3 = await loadSqlite();
    const { capi, wasm } = sqlite3;
    const db = new sqlite3.oo1.DB();

    if (bytes) {
        const copy = new Uint8Array(bytes);

        /* Anki keeps collections in WAL mode; a deserialized database must use a rollback
        journal, so the header's read/write version bytes are patched. */
        if (copy.length >= 20) {
            copy[18] = 1;
            copy[19] = 1;
        }

        const pointer = wasm.allocFromTypedArray(copy);
        const resultCode = capi.sqlite3_deserialize(
            db.pointer!,
            "main",
            pointer,
            copy.length,
            copy.length,
            capi.SQLITE_DESERIALIZE_FREEONCLOSE | capi.SQLITE_DESERIALIZE_RESIZEABLE
        );

        if (resultCode !== 0) {
            db.close();
            throw new Error(`Could not open the Anki collection (SQLite error ${resultCode}).`);
        }
    }

    const collationResult = capi.sqlite3_create_collation_v2(
        db.pointer!,
        "unicase",
        capi.SQLITE_UTF8,
        0,
        (_argument: number, leftLength: number, leftPointer: number, rightLength: number, rightPointer: number) => {
            const heap = wasm.heap8u();

            return unicaseCompare(
                decoder.decode(heap.subarray(leftPointer, leftPointer + leftLength)),
                decoder.decode(heap.subarray(rightPointer, rightPointer + rightLength))
            );
        },
        0
    );

    if (collationResult !== 0) {
        db.close();
        throw new Error("Could not register Anki's unicase collation.");
    }

    const all = (sql: string, params: SqlValue[] = []): SqlRow[] =>
        db.exec({ bind: params.length ? (params as never) : undefined, returnValue: "resultRows", rowMode: "object", sql }) as SqlRow[];

    return {
        all,
        close: () => db.close(),
        exportBytes: () => {
            const exported = capi.sqlite3_js_db_export(db.pointer!);

            /* Back to WAL markers, which is what Anki writes. */
            exported[18] = 2;
            exported[19] = 2;

            return exported;
        },
        hasTable: (name: string) => all("select 1 as found from sqlite_master where type = 'table' and name = ?", [name]).length > 0,
        run: (sql: string, params: SqlValue[] = []) => {
            db.exec({ bind: params.length ? (params as never) : undefined, sql });
        },
        scalar: (sql: string, params: SqlValue[] = []) => {
            const row = all(sql, params)[0];

            return row ? Object.values(row)[0] : undefined;
        },
    };
}
