import { decompress } from "fzstd";

/* Modern Anki packages compress their collection, media list and media files with zstd.

Decoding uses fzstd (a small pure-JS decoder). Encoding needs no library at all: a zstd frame may
be made of "raw" (uncompressed) blocks, which every zstd decoder must accept. The file is larger
than a compressed one would be, but the zip around it is deflated where that helps, and it saves
shipping a zstd encoder to the browser for an occasional export. */

export function decodeZstd(bytes: Uint8Array): Uint8Array {
    return decompress(bytes);
}

const MAXIMUM_BLOCK_SIZE = 128 * 1024;

export function encodeZstdUncompressed(bytes: Uint8Array): Uint8Array {
    const blockCount = Math.max(1, Math.ceil(bytes.length / MAXIMUM_BLOCK_SIZE));
    const output = new Uint8Array(4 + 1 + 1 + blockCount * 3 + bytes.length);
    let cursor = 0;

    /* Magic number 0xFD2FB528, little-endian. */
    output.set([0x28, 0xb5, 0x2f, 0xfd], cursor);
    cursor += 4;
    /* Frame header descriptor: no content size, not single-segment, no checksum, no dictionary —
    so a window descriptor follows. Window log 17 (exponent 7) = 128 KiB, the largest block. */
    output[cursor] = 0x00;
    cursor += 1;
    output[cursor] = 7 << 3;
    cursor += 1;

    for (let block = 0; block < blockCount; block += 1) {
        const start = block * MAXIMUM_BLOCK_SIZE;
        const chunk = bytes.subarray(start, Math.min(bytes.length, start + MAXIMUM_BLOCK_SIZE));
        const isLast = block === blockCount - 1 ? 1 : 0;
        /* Block header: bit 0 last-block, bits 1–2 type (0 = raw), bits 3–23 size. */
        const header = isLast | (0 << 1) | (chunk.length << 3);

        output[cursor] = header & 0xff;
        output[cursor + 1] = (header >>> 8) & 0xff;
        output[cursor + 2] = (header >>> 16) & 0xff;
        cursor += 3;
        output.set(chunk, cursor);
        cursor += chunk.length;
    }

    return output;
}
