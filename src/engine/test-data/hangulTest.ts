import {
    applyAEO,
    attachFinalConsonant,
    getAEOConnector,
    getFinalBatchim,
    getPredicateStem,
    getStemBatchim,
    hasFinalBatchim,
    removeFinalBatchim,
    replaceFinalBatchim,
} from "../hangul/Hangul";

let failureCount = 0;
let checkCount = 0;

function check(label: string, actual: unknown, expected: unknown): void {
    checkCount += 1;

    if (actual !== expected) {
        failureCount += 1;
        console.log(`  FAIL  ${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    }
}

function printSection(title: string): void {
    console.log(`\n////////////${title}/////////////`);
}

printSection("Batchim");

/* A noun is read as it stands; a predicate is read by its stem, which is why 먹다 has a batchim
even though the word ends in a vowel. */
const batchimCases: Array<[string, string | null, string | null]> = [
    // korean,  surface batchim,  stem batchim
    ["물", "ㄹ", "ㄹ"],
    ["커피", null, null],
    ["책", "ㄱ", "ㄱ"],
    ["값", "ㅄ", "ㅄ"],
    ["사람", "ㅁ", "ㅁ"],
    ["먹다", null, "ㄱ"],
    ["가다", null, null],
    ["춥다", null, "ㅂ"],
    ["듣다", null, "ㄷ"],
    ["예쁘다", null, null],
];

for (const [korean, surfaceBatchim, stemBatchim] of batchimCases) {
    check(`getFinalBatchim(${korean})`, getFinalBatchim(korean), surfaceBatchim);
    check(`getStemBatchim(${korean})`, getStemBatchim(korean), stemBatchim);
}

console.log(`Checked ${batchimCases.length} words for surface and stem batchim.`);

check("hasFinalBatchim(물)", hasFinalBatchim("물"), true);
check("hasFinalBatchim(커피)", hasFinalBatchim("커피"), false);

/* Nothing Hangul to read means no batchim rather than a crash. */
check("getFinalBatchim('')", getFinalBatchim(""), null);
check("getFinalBatchim('abc')", getFinalBatchim("abc"), null);
check("getFinalBatchim('?')", getFinalBatchim("?"), null);
/* Trailing punctuation should not hide the syllable in front of it. */
check("getFinalBatchim('물?')", getFinalBatchim("물?"), "ㄹ");

check("getPredicateStem(먹다)", getPredicateStem("먹다"), "먹");
check("getPredicateStem(물)", getPredicateStem("물"), "물");

printSection("아/어 Contraction");

/* The table modern Korean actually follows. Every row here previously needed a whole generated
sentence to verify. */
const aeoCases: Array<[string, string, string]> = [
    // stem,  result,  why
    ["하", "해", "하 + 여 contracts"],
    ["공부하", "공부해", "하 contraction inside a longer stem"],
    ["먹", "먹어", "batchim blocks contraction, ㅓ harmony"],
    ["잡", "잡아", "batchim blocks contraction, ㅏ harmony"],
    ["가", "가", "ㅏ + 아 absorbs"],
    ["서", "서", "ㅓ + 어 absorbs"],
    ["보내", "보내", "ㅐ + 어 absorbs"],
    ["세", "세", "ㅔ + 어 absorbs"],
    ["오", "와", "ㅗ + 아 -> ㅘ"],
    ["주", "줘", "ㅜ + 어 -> ㅝ"],
    ["배우", "배워", "ㅜ + 어 -> ㅝ after a longer stem"],
    ["마시", "마셔", "ㅣ + 어 -> ㅕ"],
    ["되", "돼", "ㅚ + 어 -> ㅙ"],
    ["아프", "아파", "ㅡ takes ㅏ from the preceding ㅏ"],
    ["바쁘", "바빠", "ㅡ takes ㅏ from the preceding ㅏ"],
    ["쓰", "써", "ㅡ with no preceding vowel defaults to ㅓ"],
    ["크", "커", "ㅡ with no preceding vowel defaults to ㅓ"],
    ["모으", "모아", "ㅡ takes ㅏ from the preceding ㅗ"],
];

for (const [stem, expected, why] of aeoCases) {
    check(`applyAEO(${stem}) [${why}]`, applyAEO(stem), expected);
}

console.log(`Checked ${aeoCases.length} contraction rules.`);

check("getAEOConnector(먹)", getAEOConnector("먹"), "어");
check("getAEOConnector(잡)", getAEOConnector("잡"), "아");
check("getAEOConnector(오)", getAEOConnector("오"), "아");

printSection("Batchim Surgery");

/* 예쁘다 -> 예쁜: strip 다, then attach ㄴ to a stem that ends on a vowel. */
check("attachFinalConsonant(예쁘, ㄴ)", attachFinalConsonant("예쁘", "ㄴ"), "예쁜");
/* A syllable that already carries a batchim is left alone. */
check("attachFinalConsonant(먹, ㄴ)", attachFinalConsonant("먹", "ㄴ"), "먹");
/* An unknown jamo is a no-op rather than a corruption. */
check("attachFinalConsonant(예쁘, x)", attachFinalConsonant("예쁘", "x"), "예쁘");

/* 춥다 -> 추워: the ㅂ irregular drops its batchim first. */
check("removeFinalBatchim(춥, ㅂ)", removeFinalBatchim("춥", "ㅂ"), "추");
/* Naming a different consonant leaves the word untouched. */
check("removeFinalBatchim(먹, ㅂ)", removeFinalBatchim("먹", "ㅂ"), "먹");
/* With no consonant named, whatever batchim is there comes off. */
check("removeFinalBatchim(먹)", removeFinalBatchim("먹"), "머");

/* 듣다 -> 들어요: the ㄷ irregular swaps ㄷ for ㄹ. */
check("replaceFinalBatchim(듣, ㄷ->ㄹ)", replaceFinalBatchim("듣", "ㄷ", "ㄹ"), "들");
/* A mismatch is a no-op. */
check("replaceFinalBatchim(먹, ㄷ->ㄹ)", replaceFinalBatchim("먹", "ㄷ", "ㄹ"), "먹");

printSection("End To End");

/* The two irregular chains the alteration definitions rely on, composed the same way the
engine composes them. */
check(
    "듣다 -> 들어요 (ㄷ irregular)",
    `${applyAEO(replaceFinalBatchim(getPredicateStem("듣다"), "ㄷ", "ㄹ"))}요`,
    "들어요"
);
check(
    "춥다 -> 추워요 (ㅂ irregular)",
    `${removeFinalBatchim(getPredicateStem("춥다"), "ㅂ")}워요`,
    "추워요"
);
check(
    "예쁘다 -> 예쁜 (attributive)",
    attachFinalConsonant(getPredicateStem("예쁘다"), "ㄴ"),
    "예쁜"
);
check(
    "좋다 -> 좋은 (attributive with batchim)",
    `${getPredicateStem("좋다")}은`,
    "좋은"
);

console.log(`\nRan ${checkCount} checks.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} Hangul check(s) failed.`);
}

console.log("All Hangul checks passed.");
