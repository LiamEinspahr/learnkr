/* Media in Anki fields is referenced by bare filename: <img src="water.jpg">, [sound:water.mp3],
and occasionally <audio>/<video>/<source> or <object data=…>. LearnKR keeps exactly that form in
note fields (so imports and exports round-trip), and swaps filenames for Storage download URLs only
at display time. Attribute values may be double-quoted, single-quoted or unquoted, and filenames
can contain spaces ("Face Shape.jpg") — both caught out a simpler pattern in the Anki clone. */

const ATTRIBUTE = String.raw`\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))`;

const PATTERNS = [
    new RegExp(String.raw`<img\b[^>]*?\ssrc${ATTRIBUTE}`, "gi"),
    new RegExp(String.raw`<(?:audio|video|source)\b[^>]*?\ssrc${ATTRIBUTE}`, "gi"),
    new RegExp(String.raw`<object\b[^>]*?\sdata${ATTRIBUTE}`, "gi"),
];

const SOUND_PATTERN = /\[sound:([^\]]+)\]/gi;

function decodeEntities(text: string): string {
    return text
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, "\"")
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">");
}

/* Only local files count: web URLs and inline data are not media to upload. */
export function isLocalMediaName(name: string): boolean {
    return name !== "" && !/^(https?:|data:|blob:|\/\/)/i.test(name);
}

export function extractMediaReferences(html: string): string[] {
    const names = new Set<string>();

    for (const pattern of PATTERNS) {
        for (const match of html.matchAll(pattern)) {
            const name = decodeEntities(match[1] ?? match[2] ?? match[3] ?? "");

            if (isLocalMediaName(name)) {
                names.add(name);
            }
        }
    }

    for (const match of html.matchAll(SOUND_PATTERN)) {
        if (isLocalMediaName(match[1])) {
            names.add(match[1]);
        }
    }

    return [...names];
}

/* Rewrites references after an upload had to rename a file (a different file of the same name
already existed). Only whole attribute values and sound tags are replaced, never substrings of
other text. */
export function renameMediaReferences(html: string, renames: Map<string, string>): string {
    if (renames.size === 0) {
        return html;
    }

    let output = html.replace(SOUND_PATTERN, (whole, name: string) => (renames.has(name) ? `[sound:${renames.get(name)}]` : whole));

    output = output.replace(
        /(\s(?:src|data)\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
        (whole, prefix: string, doubleQuoted?: string, singleQuoted?: string, bare?: string) => {
            const name = decodeEntities(doubleQuoted ?? singleQuoted ?? bare ?? "");

            return renames.has(name) ? `${prefix}"${renames.get(name)!.replace(/"/g, "&quot;")}"` : whole;
        }
    );

    return output;
}

/* Replaces filenames with display URLs for rendering. Unknown names are left as they are. */
export function resolveMediaForDisplay(html: string, urls: Map<string, string>): string {
    return renameMediaReferences(html, urls);
}
