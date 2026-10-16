/* A minimal zip reader and writer for .apkg / .colpkg packages, built on the platform's own
CompressionStream / DecompressionStream ("deflate-raw"), which modern browsers and Node 22 both
provide — so packages are handled without a zip library. Supports stored and deflated entries and
zip64 sizes, which is everything Anki writes. */

const CRC_TABLE = (() => {
    const table = new Uint32Array(256);

    for (let n = 0; n < 256; n += 1) {
        let c = n;

        for (let k = 0; k < 8; k += 1) {
            c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        }

        table[n] = c >>> 0;
    }

    return table;
})();

export function crc32(bytes: Uint8Array): number {
    let crc = 0xffffffff;

    for (let index = 0; index < bytes.length; index += 1) {
        crc = CRC_TABLE[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8);
    }

    return (crc ^ 0xffffffff) >>> 0;
}

async function runStream(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
    const response = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream));

    return new Uint8Array(await response.arrayBuffer());
}

export function inflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
    return runStream(bytes, new DecompressionStream("deflate-raw"));
}

export function deflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
    return runStream(bytes, new CompressionStream("deflate-raw"));
}

type ZipEntry = {
    compressedSize: number;
    localHeaderOffset: number;
    method: number;
    name: string;
};

export type ZipReader = {
    has: (name: string) => boolean;
    names: () => string[];
    read: (name: string) => Promise<Uint8Array | null>;
};

export function readZip(bytes: Uint8Array): ZipReader {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let endOfDirectory = -1;

    for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 65557); offset -= 1) {
        if (view.getUint32(offset, true) === 0x06054b50) {
            endOfDirectory = offset;
            break;
        }
    }

    if (endOfDirectory < 0) {
        throw new Error("This file is not a valid Anki package (not a zip archive).");
    }

    let entryCount = view.getUint16(endOfDirectory + 10, true);
    let directoryOffset = view.getUint32(endOfDirectory + 16, true);

    if (directoryOffset === 0xffffffff || entryCount === 0xffff) {
        const locator = endOfDirectory - 20;

        if (locator >= 0 && view.getUint32(locator, true) === 0x07064b50) {
            const zip64End = Number(view.getBigUint64(locator + 8, true));

            entryCount = Number(view.getBigUint64(zip64End + 32, true));
            directoryOffset = Number(view.getBigUint64(zip64End + 48, true));
        }
    }

    const decoder = new TextDecoder();
    const entries = new Map<string, ZipEntry>();
    let position = directoryOffset;

    for (let index = 0; index < entryCount; index += 1) {
        if (view.getUint32(position, true) !== 0x02014b50) {
            throw new Error("This Anki package is damaged (bad zip directory).");
        }

        const method = view.getUint16(position + 10, true);
        let compressedSize = view.getUint32(position + 20, true);
        let uncompressedSize = view.getUint32(position + 24, true);
        const nameLength = view.getUint16(position + 28, true);
        const extraLength = view.getUint16(position + 30, true);
        const commentLength = view.getUint16(position + 32, true);
        let localHeaderOffset = view.getUint32(position + 42, true);
        const name = decoder.decode(bytes.subarray(position + 46, position + 46 + nameLength));
        let extra = position + 46 + nameLength;
        const extraEnd = extra + extraLength;

        while (extra < extraEnd) {
            const id = view.getUint16(extra, true);
            const length = view.getUint16(extra + 2, true);

            if (id === 0x0001) {
                let field = extra + 4;

                if (uncompressedSize === 0xffffffff) { uncompressedSize = Number(view.getBigUint64(field, true)); field += 8; }
                if (compressedSize === 0xffffffff) { compressedSize = Number(view.getBigUint64(field, true)); field += 8; }
                if (localHeaderOffset === 0xffffffff) { localHeaderOffset = Number(view.getBigUint64(field, true)); }
            }

            extra += 4 + length;
        }

        entries.set(name, { compressedSize, localHeaderOffset, method, name });
        position += 46 + nameLength + extraLength + commentLength;
    }

    return {
        has: (name) => entries.has(name),
        names: () => [...entries.keys()],
        read: async (name) => {
            const entry = entries.get(name);

            if (!entry) {
                return null;
            }

            const local = entry.localHeaderOffset;
            const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
            const data = bytes.subarray(start, start + entry.compressedSize);

            if (entry.method === 0) {
                return data.slice();
            }

            if (entry.method === 8) {
                return inflateRaw(data);
            }

            throw new Error(`Unsupported zip compression method ${entry.method}.`);
        },
    };
}

export type ZipFile = {
    data: Uint8Array;
    name: string;
    /* Already-compressed payloads (zstd) gain nothing from deflate, so they are stored. */
    store?: boolean;
};

export async function writeZip(files: ZipFile[]): Promise<Uint8Array> {
    const encoder = new TextEncoder();
    const parts: Uint8Array[] = [];
    const directory: Uint8Array[] = [];
    let offset = 0;

    for (const file of files) {
        const name = encoder.encode(file.name);
        const crc = crc32(file.data);
        const payload = file.store ? file.data : await deflateRaw(file.data);
        const method = file.store ? 0 : 8;
        const local = new Uint8Array(30);
        const localView = new DataView(local.buffer);

        localView.setUint32(0, 0x04034b50, true);
        localView.setUint16(4, 20, true);
        localView.setUint16(6, 0x0800, true); // UTF-8 names
        localView.setUint16(8, method, true);
        localView.setUint32(14, crc, true);
        localView.setUint32(18, payload.length, true);
        localView.setUint32(22, file.data.length, true);
        localView.setUint16(26, name.length, true);
        parts.push(local, name, payload);

        const central = new Uint8Array(46);
        const centralView = new DataView(central.buffer);

        centralView.setUint32(0, 0x02014b50, true);
        centralView.setUint16(4, 20, true);
        centralView.setUint16(6, 20, true);
        centralView.setUint16(8, 0x0800, true);
        centralView.setUint16(10, method, true);
        centralView.setUint32(16, crc, true);
        centralView.setUint32(20, payload.length, true);
        centralView.setUint32(24, file.data.length, true);
        centralView.setUint16(28, name.length, true);
        centralView.setUint32(42, offset, true);
        directory.push(central, name);
        offset += local.length + name.length + payload.length;
    }

    const directorySize = directory.reduce((total, part) => total + part.length, 0);
    const end = new Uint8Array(22);
    const endView = new DataView(end.buffer);

    endView.setUint32(0, 0x06054b50, true);
    endView.setUint16(8, files.length, true);
    endView.setUint16(10, files.length, true);
    endView.setUint32(12, directorySize, true);
    endView.setUint32(16, offset, true);

    const all = [...parts, ...directory, end];
    const output = new Uint8Array(all.reduce((total, part) => total + part.length, 0));
    let cursor = 0;

    for (const part of all) {
        output.set(part, cursor);
        cursor += part.length;
    }

    return output;
}
