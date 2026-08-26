/* Hangul syllable mathematics, kept apart from the rule engine that drives it.

A Hangul syllable is a single code point composed from three indices — initial consonant,
medial vowel, final consonant — so every operation here is arithmetic on that composition
rather than string matching. None of it needs a slot, a morpheme, or a generation to run, which
is why it lives on its own: these are the fiddliest rules in the project and they are now
directly testable, and reusable by the editor rather than only by the alteration pass. */

const HANGUL_BASE_CODE = 0xac00;
const HANGUL_LAST_CODE = 0xd7a3;
const HANGUL_MEDIAL_COUNT = 21;
const HANGUL_FINAL_COUNT = 28;

export const HANGUL_FINALS = [
    "",
    "ㄱ",
    "ㄲ",
    "ㄳ",
    "ㄴ",
    "ㄵ",
    "ㄶ",
    "ㄷ",
    "ㄹ",
    "ㄺ",
    "ㄻ",
    "ㄼ",
    "ㄽ",
    "ㄾ",
    "ㄿ",
    "ㅀ",
    "ㅁ",
    "ㅂ",
    "ㅄ",
    "ㅅ",
    "ㅆ",
    "ㅇ",
    "ㅈ",
    "ㅊ",
    "ㅋ",
    "ㅌ",
    "ㅍ",
    "ㅎ",
];

export const HANGUL_MEDIALS = [
    "ㅏ",
    "ㅐ",
    "ㅑ",
    "ㅒ",
    "ㅓ",
    "ㅔ",
    "ㅕ",
    "ㅖ",
    "ㅗ",
    "ㅘ",
    "ㅙ",
    "ㅚ",
    "ㅛ",
    "ㅜ",
    "ㅝ",
    "ㅞ",
    "ㅟ",
    "ㅠ",
    "ㅡ",
    "ㅢ",
    "ㅣ",
];

const FINAL_BY_JAMO: Record<string, number> = HANGUL_FINALS.reduce(
    (result, final, index) => {
        if (final !== "") {
            result[final] = index;
        }

        return result;
    },
    {} as Record<string, number>
);

export type DecomposedSyllable = {
    initialIndex: number;
    medialIndex: number;
    finalIndex: number;
};

export function decomposeSyllable(
    syllable: string
): DecomposedSyllable | null {
    const syllableCode = syllable.charCodeAt(0);

    if (syllableCode < HANGUL_BASE_CODE || syllableCode > HANGUL_LAST_CODE) {
        return null;
    }

    const offset = syllableCode - HANGUL_BASE_CODE;

    return {
        initialIndex: Math.floor(offset / (HANGUL_MEDIAL_COUNT * HANGUL_FINAL_COUNT)),
        medialIndex: Math.floor((offset % (HANGUL_MEDIAL_COUNT * HANGUL_FINAL_COUNT)) / HANGUL_FINAL_COUNT),
        finalIndex: offset % HANGUL_FINAL_COUNT,
    };
}

export function composeSyllable(
    decomposed: DecomposedSyllable
): string {
    return String.fromCharCode(
        HANGUL_BASE_CODE +
        (decomposed.initialIndex * HANGUL_MEDIAL_COUNT * HANGUL_FINAL_COUNT) +
        (decomposed.medialIndex * HANGUL_FINAL_COUNT) +
        decomposed.finalIndex
    );
}

/* Scans backwards for the last actual Hangul syllable, so trailing punctuation or Latin text
does not stop a word from being read. */
export function getLastSyllableIndex(
    value: string
): number {
    for (let index = value.length - 1; index >= 0; index--) {
        if (decomposeSyllable(value[index]) !== null) {
            return index;
        }
    }

    return -1;
}

export function replaceLastSyllable(
    value: string,
    decomposed: DecomposedSyllable
): string {
    const lastSyllableIndex = getLastSyllableIndex(value);

    if (lastSyllableIndex === -1) {
        return value;
    }

    return `${value.slice(0, lastSyllableIndex)}${composeSyllable(decomposed)}${value.slice(lastSyllableIndex + 1)}`;
}

/* The final consonant of the last syllable, or null when it ends on a vowel. */
export function getFinalBatchim(
    value: string
): string | null {
    const lastSyllableIndex = getLastSyllableIndex(value);

    if (lastSyllableIndex === -1) {
        return null;
    }

    const decomposed = decomposeSyllable(value[lastSyllableIndex]);

    if (decomposed === null || decomposed.finalIndex === 0) {
        return null;
    }

    return HANGUL_FINALS[decomposed.finalIndex];
}

export function hasFinalBatchim(
    value: string
): boolean {
    return getFinalBatchim(value) !== null;
}

export function removeEnding(
    value: string,
    ending: string
): string {
    if (!value.endsWith(ending)) {
        return value;
    }

    return value.slice(0, -ending.length);
}

/* Drops the dictionary-form 다 so a predicate is read by its stem. 먹다 is a word ending in a
vowel but a stem ending in ㄱ, and every rule that asks about batchim means the stem. */
export function getPredicateStem(
    korean: string
): string {
    return removeEnding(korean, "다");
}

/* The batchim the engine actually reasons about: the stem's, not the surface form's. Both the
alteration rules and the morpheme editor read a word through this, so the two can never come to
different conclusions about the same Korean. */
export function getStemBatchim(
    korean: string
): string | null {
    return getFinalBatchim(getPredicateStem(korean));
}

export function attachFinalConsonant(
    value: string,
    finalConsonant: string
): string {
    const finalIndex = FINAL_BY_JAMO[finalConsonant];

    if (finalIndex === undefined) {
        return value;
    }

    const lastSyllableIndex = getLastSyllableIndex(value);

    if (lastSyllableIndex === -1) {
        return value;
    }

    const decomposed = decomposeSyllable(value[lastSyllableIndex]);

    if (decomposed === null || decomposed.finalIndex !== 0) {
        return value;
    }

    return replaceLastSyllable(value, {
        ...decomposed,
        finalIndex,
    });
}

export function removeFinalBatchim(
    value: string,
    finalConsonant?: string
): string {
    const lastSyllableIndex = getLastSyllableIndex(value);

    if (lastSyllableIndex === -1) {
        return value;
    }

    const decomposed = decomposeSyllable(value[lastSyllableIndex]);

    if (decomposed === null || decomposed.finalIndex === 0) {
        return value;
    }

    const currentFinalConsonant = HANGUL_FINALS[decomposed.finalIndex];

    if (finalConsonant !== undefined && currentFinalConsonant !== finalConsonant) {
        return value;
    }

    return replaceLastSyllable(value, {
        ...decomposed,
        finalIndex: 0,
    });
}

export function replaceFinalBatchim(
    value: string,
    fromFinalConsonant: string,
    toFinalConsonant: string
): string {
    const lastSyllableIndex = getLastSyllableIndex(value);
    const toFinalIndex = FINAL_BY_JAMO[toFinalConsonant];

    if (lastSyllableIndex === -1 || toFinalIndex === undefined) {
        return value;
    }

    const decomposed = decomposeSyllable(value[lastSyllableIndex]);

    if (decomposed === null) {
        return value;
    }

    if (HANGUL_FINALS[decomposed.finalIndex] !== fromFinalConsonant) {
        return value;
    }

    return replaceLastSyllable(value, {
        ...decomposed,
        finalIndex: toFinalIndex,
    });
}

export function getLastVowel(
    value: string
): string | null {
    for (let index = value.length - 1; index >= 0; index--) {
        const decomposed = decomposeSyllable(value[index]);

        if (decomposed !== null) {
            return HANGUL_MEDIALS[decomposed.medialIndex];
        }
    }

    return null;
}

/* Vowel harmony: ㅏ and ㅗ take 아, everything else takes 어. */
export function getAEOConnector(
    stem: string
): "아" | "어" {
    const lastVowel = getLastVowel(stem);

    if (lastVowel === "ㅏ" || lastVowel === "ㅗ") {
        return "아";
    }

    return "어";
}

function getPreviousVowel(
    value: string,
    beforeIndex: number
): string | null {
    for (let index = beforeIndex - 1; index >= 0; index--) {
        const decomposed = decomposeSyllable(value[index]);

        if (decomposed !== null) {
            return HANGUL_MEDIALS[decomposed.medialIndex];
        }
    }

    return null;
}

function applyEuContraction(
    stem: string,
    lastSyllableIndex: number,
    decomposed: DecomposedSyllable
): string {
    /*
    * For final ㅡ, Korean normally looks to the preceding vowel
    * to determine 아 vs 어.
    *
    * If there is no preceding Korean vowel, default to 어.
    */

    const previousVowel = getPreviousVowel(stem, lastSyllableIndex);

    const replacementMedial =
        previousVowel === "ㅏ" || previousVowel === "ㅗ"
            ? "ㅏ"
            : "ㅓ";

    return replaceLastSyllable(stem, {
        ...decomposed,
        medialIndex: HANGUL_MEDIALS.indexOf(replacementMedial),
    });
}

/* Attaches the 아/어 connective to a stem, applying the contractions modern Korean makes when
the stem already ends on a vowel. */
export function applyAEO(
    stem: string
): string {
    /*
    * 하 + 여 -> 해
    *
    * This is handled specially because modern Korean contracts
    * 하여 -> 해.
    */
    if (stem.endsWith("하")) {
        return `${stem.slice(0, -1)}해`;
    }

    const lastSyllableIndex = getLastSyllableIndex(stem);

    if (lastSyllableIndex === -1) {
        return `${stem}어`;
    }

    const decomposed = decomposeSyllable(stem[lastSyllableIndex]);

    if (decomposed === null) {
        return `${stem}어`;
    }

    const medial = HANGUL_MEDIALS[decomposed.medialIndex];

    /*
    * If the stem ends in batchim, no vowel contraction can happen
    * on the final syllable.
    *
    * 먹 -> 먹어
    * 잡 -> 잡아
    */
    if (decomposed.finalIndex !== 0) {
        return `${stem}${getAEOConnector(stem)}`;
    }

    /*
    * ㅡ is special because the preceding vowel determines
    * whether it becomes ㅏ or ㅓ.
    *
    * 아프 -> 아파
    * 바쁘 -> 바빠
    * 쓰 -> 써
    * 크 -> 커
    */
    if (medial === "ㅡ") {
        return applyEuContraction(stem, lastSyllableIndex, decomposed);
    }

    const connector = getAEOConnector(stem);

    /*
    * ㅏ + 아 -> ㅏ
    * 가 + 아 -> 가
    *
    * ㅓ + 어 -> ㅓ
    * 서 + 어 -> 서
    */
    if (
        (medial === "ㅏ" && connector === "아") ||
        (medial === "ㅓ" && connector === "어")
    ) {
        return stem;
    }

    /*
    * ㅐ + 어 -> ㅐ
    * 보내 + 어 -> 보내
    *
    * ㅔ + 어 -> ㅔ
    * 세 + 어 -> 세
    */
    if (
        (medial === "ㅐ" || medial === "ㅔ") &&
        connector === "어"
    ) {
        return stem;
    }

    /*
    * ㅗ + 아 -> ㅘ
    * 오 + 아 -> 와
    */
    if (medial === "ㅗ" && connector === "아") {
        return replaceLastSyllable(stem, {
            ...decomposed,
            medialIndex: HANGUL_MEDIALS.indexOf("ㅘ"),
        });
    }

    /*
    * ㅜ + 어 -> ㅝ
    * 주 + 어 -> 줘
    * 배우 + 어 -> 배워
    */
    if (medial === "ㅜ" && connector === "어") {
        return replaceLastSyllable(stem, {
            ...decomposed,
            medialIndex: HANGUL_MEDIALS.indexOf("ㅝ"),
        });
    }

    /*
    * ㅣ + 어 -> ㅕ
    * 마시 + 어 -> 마셔
    */
    if (medial === "ㅣ" && connector === "어") {
        return replaceLastSyllable(stem, {
            ...decomposed,
            medialIndex: HANGUL_MEDIALS.indexOf("ㅕ"),
        });
    }

    /*
    * ㅚ + 어 -> ㅙ
    * 되 + 어 -> 돼
    *
    * This uses the common contracted modern form.
    */
    if (medial === "ㅚ" && connector === "어") {
        return replaceLastSyllable(stem, {
            ...decomposed,
            medialIndex: HANGUL_MEDIALS.indexOf("ㅙ"),
        });
    }

    /*
    * No contraction rule matched.
    *
    * 먹 -> 먹어 is handled above by batchim.
    * Other vowel-final stems simply receive 아/어.
    */
    return `${stem}${connector}`;
}
