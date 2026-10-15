import { DEFAULT_FSRS_PARAMETERS } from "../cycle/fsrs/Fsrs";
import type { FlashcardDeck, FlashcardDeckConfig } from "../structure/FlashcardDeck";
import type { FlashcardNotetype } from "../structure/FlashcardNotetype";

/* What a fresh flashcard collection starts with. Ids here are fixed strings, not generated:
pages look these up by id (the vocabulary table is "the notes of the vocabulary notetype"), and
writing them twice must land on the same documents. */

export const DEFAULT_DECK_CONFIG_ID = "default";
export const DEFAULT_DECK_ID = "default";
export const VOCABULARY_DECK_CONFIG_ID = "vocabulary";
export const VOCABULARY_DECK_ID = "vocabulary";
export const VOCABULARY_NOTETYPE_ID = "learnkr-vocabulary";

/* Field ids of the vocabulary notetype, named after the VocabWord properties they replace so the
mapping between the two reads as identity. */
export const VOCABULARY_FIELD_IDS = {
    english: "english",
    extraNotes: "extraNotes",
    korean: "korean",
    nuance: "nuance",
} as const;

export const VOCABULARY_RECOGNITION_TEMPLATE_ID = "recognition";

/* Anki's defaults, except FSRS is always on: there is no SM-2 history in LearnKR to stay
compatible with. */
export function createDefaultDeckConfig(): FlashcardDeckConfig {
    return {
        desiredRetention: 0.9,
        fsrsParameters: [...DEFAULT_FSRS_PARAMETERS],
        id: DEFAULT_DECK_CONFIG_ID,
        learningStepsMinutes: [1, 10],
        maximumIntervalDays: 36500,
        name: "Default",
        newCardsPerDay: 20,
        relearningStepsMinutes: [10],
        reviewsPerDay: 200,
    };
}

/* The vocabulary table's own preset: no learning steps, for now. Reviewing from the table is one
click per word, and with Anki's 1m/10m steps a word marked reviewed would come back ten minutes
later needing a second click — fine on a review screen, awkward in a table. So Mark Reviewed
graduates a new word straight to a multi-day FSRS interval, as the table always behaved.

Intended to switch to the default steps once the review screen exists. Relearning steps stay, so
Forgot on a review card still brings the word back the same day. */
export function createVocabularyDeckConfig(): FlashcardDeckConfig {
    return {
        ...createDefaultDeckConfig(),
        id: VOCABULARY_DECK_CONFIG_ID,
        learningStepsMinutes: [],
        name: "Vocabulary (no learning steps)",
    };
}

export function createDefaultDeckConfigs(): FlashcardDeckConfig[] {
    return [createDefaultDeckConfig(), createVocabularyDeckConfig()];
}

function createDeck(id: string, name: string, description: string, deckConfigId: string, now: Date): FlashcardDeck {
    return { createdAt: now, deckConfigId, description, id, modifiedAt: now, name };
}

export function createDefaultDecks(now: Date): FlashcardDeck[] {
    return [
        createDeck(DEFAULT_DECK_ID, "Default", "", DEFAULT_DECK_CONFIG_ID, now),
        createDeck(VOCABULARY_DECK_ID, "Vocabulary", "Words from the vocabulary table.", VOCABULARY_DECK_CONFIG_ID, now),
    ];
}

const CARD_CSS = `.card {
    font-family: arial, "Noto Sans KR", "Malgun Gothic", sans-serif;
    font-size: 20px;
    text-align: center;
}
`;

/* The vocabulary table's words as flashcards. The nuance and extra-notes fields only appear on
the back when they hold something, so a bare word does not show two empty headings. */
export function createVocabularyNotetype(now: Date): FlashcardNotetype {
    return {
        createdAt: now,
        css: `${CARD_CSS}.korean {
    font-size: 32px;
}
.notes {
    margin-top: 16px;
    font-size: 16px;
    text-align: left;
    opacity: 0.85;
}
`,
        fields: [
            { description: "", id: VOCABULARY_FIELD_IDS.korean, name: "Korean" },
            { description: "", id: VOCABULARY_FIELD_IDS.english, name: "English" },
            { description: "Notes related to nuance", id: VOCABULARY_FIELD_IDS.nuance, name: "Nuance" },
            { description: "Anything else", id: VOCABULARY_FIELD_IDS.extraNotes, name: "Extra Notes" },
        ],
        id: VOCABULARY_NOTETYPE_ID,
        isBuiltIn: true,
        kind: "standard",
        modifiedAt: now,
        name: "LearnKR Vocabulary",
        sortFieldId: VOCABULARY_FIELD_IDS.korean,
        templates: [
            {
                answerFormat: [
                    "{{FrontSide}}",
                    "",
                    "<hr id=answer>",
                    "",
                    "{{English}}",
                    "{{#Nuance}}<div class=\"notes\"><b>Nuance:</b> {{Nuance}}</div>{{/Nuance}}",
                    "{{#Extra Notes}}<div class=\"notes\">{{Extra Notes}}</div>{{/Extra Notes}}",
                ].join("\n"),
                engineVariants: null,
                id: VOCABULARY_RECOGNITION_TEMPLATE_ID,
                name: "Korean → English",
                questionFormat: "<div class=\"korean\">{{Korean}}</div>",
            },
        ],
    };
}

const BASIC_ANSWER = (field: string) => `{{FrontSide}}\n\n<hr id=answer>\n\n${field}`;

/* Anki's stock notetypes, so ordinary cards can be made the way they are in Anki. */
export function createStockNotetypes(now: Date): FlashcardNotetype[] {
    const basicFields = [
        { description: "", id: "front", name: "Front" },
        { description: "", id: "back", name: "Back" },
    ];

    return [
        {
            createdAt: now, css: CARD_CSS, fields: basicFields, id: "basic", isBuiltIn: true, kind: "standard",
            modifiedAt: now, name: "Basic", sortFieldId: "front",
            templates: [
                { answerFormat: BASIC_ANSWER("{{Back}}"), engineVariants: null, id: "card1", name: "Card 1", questionFormat: "{{Front}}" },
            ],
        },
        {
            createdAt: now, css: CARD_CSS, fields: basicFields, id: "basic-reversed", isBuiltIn: true, kind: "standard",
            modifiedAt: now, name: "Basic (and reversed card)", sortFieldId: "front",
            templates: [
                { answerFormat: BASIC_ANSWER("{{Back}}"), engineVariants: null, id: "card1", name: "Card 1", questionFormat: "{{Front}}" },
                { answerFormat: BASIC_ANSWER("{{Front}}"), engineVariants: null, id: "card2", name: "Card 2", questionFormat: "{{Back}}" },
            ],
        },
        {
            createdAt: now,
            css: `${CARD_CSS}.cloze {
    font-weight: bold;
    color: blue;
}
.nightMode .cloze {
    color: lightblue;
}
`,
            fields: [
                { description: "", id: "text", name: "Text" },
                { description: "", id: "backExtra", name: "Back Extra" },
            ],
            id: "cloze", isBuiltIn: true, kind: "cloze", modifiedAt: now, name: "Cloze", sortFieldId: "text",
            templates: [
                { answerFormat: "{{cloze:Text}}<br>\n{{Back Extra}}", engineVariants: null, id: "cloze", name: "Cloze", questionFormat: "{{cloze:Text}}" },
            ],
        },
    ];
}

export function createBuiltInNotetypes(now: Date): FlashcardNotetype[] {
    return [createVocabularyNotetype(now), ...createStockNotetypes(now)];
}
