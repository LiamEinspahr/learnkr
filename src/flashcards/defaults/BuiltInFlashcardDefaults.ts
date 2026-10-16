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
export const MULTIPLE_CHOICE_NOTETYPE_ID = "multiple-choice";
export const ENGINE_NOTETYPE_ID = "learnkr-engine";

/* Field ids of the engine notetype. The first four are filled by the sentence engine each time a
card is shown (cycle/engine/EngineCardGeneration); anything else on the notetype — Notes, or a
field added later — is typed in and stored like any other field. */
export const ENGINE_FIELD_IDS = {
    english: "english",
    korean: "korean",
    notes: "notes",
    pattern: "pattern",
    variants: "variants",
} as const;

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

/* The vocabulary deck's own preset, with Anki's standard learning steps (1m, 10m): a new or
forgotten word comes back later in the same session until it has been answered Good on the last
step. It is a separate preset rather than the default one so the vocabulary deck's daily limits
can be tuned without affecting other decks.

(Before the review screen existed this preset had no learning steps, so Mark Reviewed in the
table graduated a word in one click. Nothing in production was ever written with that version.) */
export function createVocabularyDeckConfig(): FlashcardDeckConfig {
    return {
        ...createDefaultDeckConfig(),
        id: VOCABULARY_DECK_CONFIG_ID,
        name: "Vocabulary",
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

const QUIZ_CSS = `${CARD_CSS}.instruction {
    margin-top: 6px;
    font-size: 14px;
    opacity: 0.7;
}
.explanation {
    max-width: 640px;
    margin: 16px auto 0;
    font-size: 16px;
    text-align: left;
}
`;

const EXPLANATION_FIELD = { description: "Optional: why the answer is what it is", id: "explanation", name: "Explanation" };
const EXPLANATION_BLOCK = "{{#Explanation}}<div class=\"explanation\">{{Explanation}}</div>{{/Explanation}}";

function createQuizNotetype(now: Date, input: Pick<FlashcardNotetype, "fields" | "id" | "name" | "sortFieldId"> & { answerFormat: string; questionFormat: string }): FlashcardNotetype {
    return {
        createdAt: now, css: QUIZ_CSS, fields: input.fields, id: input.id, isBuiltIn: true, kind: "standard",
        modifiedAt: now, name: input.name, sortFieldId: input.sortFieldId,
        templates: [
            { answerFormat: input.answerFormat, engineVariants: null, id: "card1", name: "Card 1", questionFormat: input.questionFormat },
        ],
    };
}

/* LearnKR's quiz notetypes (cycle/quiz). Each choice, statement and blank carries its own
explanation, and every type has an optional Explanation for the card as a whole. They are built-in
so they exist for every account, but nothing depends on them the way the vocabulary page depends
on its notetype; only the fields the templates read are protected. */
export function createQuizNotetypes(now: Date): FlashcardNotetype[] {
    const questionField = { description: "", id: "question", name: "Question" };
    const statementFields = [
        questionField,
        { description: "One statement per row; tick the ones that apply", id: "statements", name: "Statements" },
        EXPLANATION_FIELD,
    ];
    const selectBack = `{{FrontSide}}\n\n<hr id=answer>\n\n${EXPLANATION_BLOCK}`;

    return [
        createQuizNotetype(now, {
            answerFormat: selectBack,
            fields: [
                questionField,
                { description: "One choice per row; tick the correct one", id: "choices", name: "Choices" },
                EXPLANATION_FIELD,
            ],
            id: MULTIPLE_CHOICE_NOTETYPE_ID,
            name: "Multiple Choice",
            questionFormat: "<div class=\"question\">{{Question}}</div>\n{{choice:Choices}}",
            sortFieldId: "question",
        }),
        createQuizNotetype(now, {
            answerFormat: selectBack,
            fields: statementFields,
            id: "select-all",
            name: "Select All That Apply",
            questionFormat: "<div class=\"question\">{{Question}}</div>\n<div class=\"instruction\">Select all that apply.</div>\n{{select:Statements}}",
            sortFieldId: "question",
        }),
        createQuizNotetype(now, {
            answerFormat: selectBack,
            fields: statementFields,
            id: "select-all-not",
            name: "Select All That Don't Apply",
            questionFormat: "<div class=\"question\">{{Question}}</div>\n<div class=\"instruction\">Select all that do <b>not</b> apply.</div>\n{{select-not:Statements}}",
            sortFieldId: "question",
        }),
        createQuizNotetype(now, {
            answerFormat: `{{FrontSide}}\n\n<hr id=answer>\n\n{{blank-notes:Blank Notes}}\n${EXPLANATION_BLOCK}`,
            fields: [
                { description: "Mark each blank with the Blank button (Ctrl+Shift+C)", id: "text", name: "Text" },
                { description: "", id: "blankNotes", name: "Blank Notes" },
                EXPLANATION_FIELD,
            ],
            id: "fill-blanks",
            name: "Fill in the Blanks",
            questionFormat: "{{blanks:Text}}",
            sortFieldId: "text",
        }),
        createQuizNotetype(now, {
            answerFormat: `{{Question}}\n\n<hr id=answer>\n\n{{type:Answer}}\n${EXPLANATION_BLOCK}`,
            fields: [
                questionField,
                { description: "What has to be typed", id: "answer", name: "Answer" },
                EXPLANATION_FIELD,
            ],
            id: "type-answer",
            name: "Type in the Answer",
            questionFormat: "<div class=\"question\">{{Question}}</div>\n<br>\n{{type:Answer}}",
            sortFieldId: "question",
        }),
    ];
}

/* Sentence-pattern cards: the note stores a pattern from the Engine page (and any variations to
hold fixed), and every showing generates a fresh sentence from it, so the card drills the pattern
rather than one sentence. More card types can be added in the note type manager, each optionally
fixing variations of its own — "past tense" as one card, "present" as another. */
export function createEngineNotetype(now: Date): FlashcardNotetype {
    return {
        createdAt: now,
        css: `${CARD_CSS}.korean {
    font-size: 30px;
}
.english {
    font-size: 22px;
}
.meta {
    margin-top: 14px;
    font-size: 13px;
    opacity: 0.6;
}
.notes {
    margin-top: 16px;
    font-size: 16px;
    opacity: 0.85;
}
`,
        fields: [
            { description: "Generated by the sentence engine", id: ENGINE_FIELD_IDS.korean, name: "Korean" },
            { description: "Generated by the sentence engine", id: ENGINE_FIELD_IDS.english, name: "English" },
            { description: "Generated: the pattern's id", id: ENGINE_FIELD_IDS.pattern, name: "Pattern" },
            { description: "Generated: the variations this sentence used", id: ENGINE_FIELD_IDS.variants, name: "Variants" },
            { description: "Anything to show on the back", id: ENGINE_FIELD_IDS.notes, name: "Notes" },
        ],
        id: ENGINE_NOTETYPE_ID,
        isBuiltIn: true,
        kind: "engine",
        modifiedAt: now,
        name: "Sentence Pattern",
        sortFieldId: ENGINE_FIELD_IDS.pattern,
        templates: [
            {
                answerFormat: [
                    "{{FrontSide}}",
                    "",
                    "<hr id=answer>",
                    "",
                    "<div class=\"english\">{{English}}</div>",
                    "<div class=\"meta\">{{Pattern}}{{#Variants}} · {{Variants}}{{/Variants}}</div>",
                    "{{#Notes}}<div class=\"notes\">{{Notes}}</div>{{/Notes}}",
                ].join("\n"),
                engineVariants: null,
                id: "card1",
                name: "Korean → English",
                questionFormat: "<div class=\"korean\">{{Korean}}</div>",
            },
        ],
    };
}

export function createBuiltInNotetypes(now: Date): FlashcardNotetype[] {
    return [createVocabularyNotetype(now), ...createStockNotetypes(now), ...createQuizNotetypes(now), createEngineNotetype(now)];
}
