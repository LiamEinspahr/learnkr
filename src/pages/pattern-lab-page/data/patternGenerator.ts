import type {
  PatternLabActionFrame,
  PatternLabActionForms,
  PatternLabAdjectiveForms,
  PatternLabNounType,
  PatternLabWord,
} from "../../../types/PatternLabWord";

export type ExtraKind =
  | "time"
  | "frequency"
  | "degree"
  | "quantifier"
  | "pronoun"
  | "direction";

export type ConversationPattern = {
  id: number;
  koreanPattern: string;
  coreMeaning: string;
  family: "noun" | "verb" | "adjective" | "connector" | "comparison";
};

export type PuzzlePiece = {
  id: string;
  text: string;
  gloss: string;
  role: string;
};

export type GeneratedPatternCard = {
  pattern: ConversationPattern;
  englishTarget: string;
  answerPieces: PuzzlePiece[];
  bankPieces: PuzzlePiece[];
  explanation: string;
  extrasUsed: string[];
  sourceLabel: string;
};

export type GeneratorSettings = Record<ExtraKind, boolean>;

type Subject = {
  ko: string;
  en: string;
};

type Noun = {
  id?: string;
  ko: string;
  en: string;
  tags: string[];
  nounType?: PatternLabNounType;
  comparableGroup?: string;
  canPossess?: boolean;
  identity?: boolean;
  naturalAsRequestItem?: boolean;
  objectParticleForm?: string;
  subjectParticleForm?: string;
  topicParticleForm?: string;
  safePatterns?: number[];
  blockedPatterns?: number[];
  safeActionIds?: string[];
  blockedActionIds?: string[];
  safeAdjectiveIds?: string[];
  blockedAdjectiveIds?: string[];
};

type Action = {
  id?: string;
  dictionary: string;
  actionFrame?: PatternLabActionFrame;
  objectTags: string[];
  en: string;
  enPast: string;
  enGerund: string;
  present: string;
  past: string;
  politeStem: string;
  stem: string;
  lForm: string;
  pastMod: string;
  presentMod: string;
  ifForm: string;
  command: string;
  safePatterns?: number[];
  blockedPatterns?: number[];
  safeObjectNounIds?: string[];
  blockedObjectNounIds?: string[];
  noObject?: boolean;
  fixedSubject?: Subject;
};

type Adjective = {
  id?: string;
  dictionary: string;
  subjectTags: string[];
  en: string;
  present: string;
  past: string;
  exclaim: string;
  right: string;
  futureGuess: string;
  connective: string;
  since: string;
  but: string;
  ifForm: string;
  background: string;
  becauseYouSee: string;
  asYouKnow: string;
  evenIf: string;
  looks: string;
  became: string;
  apparently: string;
  safePatterns?: number[];
  blockedPatterns?: number[];
  safeSubjectNounIds?: string[];
  blockedSubjectNounIds?: string[];
};

type Extra = {
  kind: ExtraKind;
  ko: string;
  en: string;
  role: string;
  tenses?: ("present" | "past" | "future")[];
  tags?: string[];
  safePatterns?: number[];
  blockedPatterns?: number[];
};

type LabPlace = {
  ko: string;
  en: string;
};

type DecoyPiece = {
  text: string;
  gloss: string;
  role: string;
};

type BuildContext = {
  settings: GeneratorSettings;
  sequence: number;
  pools: GeneratorPools;
};

type GeneratorPools = {
  subjects: Subject[];
  nouns: Noun[];
  identityNouns: Noun[];
  actions: Action[];
  adjectives: Adjective[];
  times: Extra[];
  frequencies: Extra[];
  degrees: Extra[];
  quantifiers: Extra[];
  directions: Extra[];
  places: LabPlace[];
  decoys: DecoyPiece[];
  sourceLabel: string;
};

export const conversationPatterns: ConversationPattern[] = [
  { id: 1, koreanPattern: "N + 이에요/예요", coreMeaning: "am / is / are", family: "noun" },
  { id: 2, koreanPattern: "N + 이/가 아니에요", coreMeaning: "am not / is not", family: "noun" },
  { id: 3, koreanPattern: "N + 이/가 있어요/없어요", coreMeaning: "have / don't have; there is/isn't", family: "noun" },
  { id: 4, koreanPattern: "N + 을/를 좋아해요", coreMeaning: "like ~", family: "verb" },
  { id: 5, koreanPattern: "N + 주세요", coreMeaning: "please give me ~", family: "noun" },
  { id: 6, koreanPattern: "V + 아/어요", coreMeaning: "do ~; present tense", family: "verb" },
  { id: 7, koreanPattern: "V + 았/었어요", coreMeaning: "did ~; past tense", family: "verb" },
  { id: 8, koreanPattern: "V + (으)ㄹ 거예요", coreMeaning: "will / going to ~", family: "verb" },
  { id: 9, koreanPattern: "V + 고 싶어요", coreMeaning: "want to ~", family: "verb" },
  { id: 10, koreanPattern: "V + 고 있어요", coreMeaning: "am ~ing", family: "verb" },
  { id: 11, koreanPattern: "못 + V", coreMeaning: "can't ~", family: "verb" },
  { id: 12, koreanPattern: "V + 아/어야 해요", coreMeaning: "have to / must ~", family: "verb" },
  { id: 13, koreanPattern: "V + 아/어도 돼요?", coreMeaning: "can I? / is it okay to?", family: "verb" },
  { id: 14, koreanPattern: "V + (으)면 안 돼요", coreMeaning: "must not / shouldn't", family: "verb" },
  { id: 15, koreanPattern: "V + 지 마세요", coreMeaning: "don't ~", family: "verb" },
  { id: 16, koreanPattern: "V + (으)세요", coreMeaning: "please ~", family: "verb" },
  { id: 17, koreanPattern: "V + 아/어 주세요", coreMeaning: "please do ~ for me", family: "verb" },
  { id: 18, koreanPattern: "V + 아/어 보다", coreMeaning: "try doing ~", family: "verb" },
  { id: 19, koreanPattern: "V + (으)ㄹ까요?", coreMeaning: "shall we? / shall I?", family: "verb" },
  { id: 20, koreanPattern: "V + (으)ㄹ게요", coreMeaning: "I'll ~; intention/promise", family: "verb" },
  { id: 21, koreanPattern: "V + (으)려고 해요", coreMeaning: "planning/intending to ~", family: "verb" },
  { id: 22, koreanPattern: "V + (으)러 가다/오다", coreMeaning: "go/come to do ~", family: "verb" },
  { id: 23, koreanPattern: "V/A + 네요", coreMeaning: "wow / realization", family: "adjective" },
  { id: 24, koreanPattern: "V/A + 죠", coreMeaning: "~, right?", family: "adjective" },
  { id: 25, koreanPattern: "V/A + 겠어요", coreMeaning: "will / must be / suppose", family: "adjective" },
  { id: 26, koreanPattern: "V/A + 아/어서", coreMeaning: "because / so", family: "connector" },
  { id: 27, koreanPattern: "V/A + (으)니까", coreMeaning: "because / since", family: "connector" },
  { id: 28, koreanPattern: "V/A + 지만", coreMeaning: "but / although", family: "connector" },
  { id: 29, koreanPattern: "V/A + (으)면", coreMeaning: "if / when", family: "connector" },
  { id: 30, koreanPattern: "V + 기 전에", coreMeaning: "before doing ~", family: "connector" },
  { id: 31, koreanPattern: "V + (으)ㄹ래요", coreMeaning: "want to / will; wanna?", family: "verb" },
  { id: 32, koreanPattern: "V/A + (으)ㄴ/는데", coreMeaning: "but / and / background", family: "connector" },
  { id: 33, koreanPattern: "V/A + 거든요", coreMeaning: "because / you see", family: "adjective" },
  { id: 34, koreanPattern: "V/A + 잖아요", coreMeaning: "you know / as you know", family: "adjective" },
  { id: 35, koreanPattern: "V + (으)ㄴ 적이 있어요", coreMeaning: "have experience doing ~", family: "verb" },
  { id: 36, koreanPattern: "V + 아/어 봤어요", coreMeaning: "have tried doing ~", family: "verb" },
  { id: 37, koreanPattern: "V + 는 것 같아요", coreMeaning: "I think / seems like", family: "verb" },
  { id: 38, koreanPattern: "V + (으)ㄹ 때", coreMeaning: "when doing ~", family: "connector" },
  { id: 39, koreanPattern: "V + 기로 했어요", coreMeaning: "decided to ~", family: "verb" },
  { id: 40, koreanPattern: "V + 게 됐어요", coreMeaning: "ended up / came to ~", family: "verb" },
  { id: 41, koreanPattern: "V + 아/어 버렸어요", coreMeaning: "completely ended up doing ~", family: "verb" },
  { id: 42, koreanPattern: "V + 고 나서", coreMeaning: "after doing ~", family: "connector" },
  { id: 43, koreanPattern: "V + 자마자", coreMeaning: "as soon as ~", family: "connector" },
  { id: 44, koreanPattern: "V + (으)면서", coreMeaning: "while doing ~", family: "connector" },
  { id: 45, koreanPattern: "V + 다가", coreMeaning: "was doing ~ and then", family: "connector" },
  { id: 46, koreanPattern: "V + (으)ㄴ 지 ~ 됐어요", coreMeaning: "it's been ~ since", family: "verb" },
  { id: 47, koreanPattern: "V + (으)ㄹ 줄 알아요", coreMeaning: "know how to ~", family: "verb" },
  { id: 48, koreanPattern: "V + (으)려면", coreMeaning: "if you want/intend to ~", family: "connector" },
  { id: 49, koreanPattern: "V/A + 아/어도", coreMeaning: "even if / even though", family: "connector" },
  { id: 50, koreanPattern: "V + 는 동안", coreMeaning: "while / during", family: "connector" },
  { id: 51, koreanPattern: "N + 처럼", coreMeaning: "like / similar to", family: "comparison" },
  { id: 52, koreanPattern: "N + 보다 더", coreMeaning: "more than ~", family: "comparison" },
  { id: 53, koreanPattern: "N + 밖에 없어요", coreMeaning: "only / nothing but", family: "noun" },
  { id: 54, koreanPattern: "V + 기 시작했어요", coreMeaning: "started doing ~", family: "verb" },
  { id: 55, koreanPattern: "A + 아/어 보여요", coreMeaning: "looks / appears ~", family: "adjective" },
  { id: 56, koreanPattern: "A + 아/어졌어요", coreMeaning: "became / got ~", family: "adjective" },
  { id: 57, koreanPattern: "V/A + 나 봐요", coreMeaning: "I guess / apparently", family: "adjective" },
  { id: 58, koreanPattern: "V + (으)ㄹ 뻔했어요", coreMeaning: "almost did ~", family: "verb" },
  { id: 59, koreanPattern: "V + 는 게 좋겠어요", coreMeaning: "it would be better to / you'd better", family: "verb" },
];

const subjects: Subject[] = [
  { ko: "저는", en: "I" },
  { ko: "우리는", en: "we" },
];

const identityNouns: Noun[] = [
  { ko: "학생", en: "a student", tags: ["person"], identity: true },
  { ko: "친구", en: "a friend", tags: ["person"], identity: true },
  { ko: "선생님", en: "a teacher", tags: ["person"], identity: true },
  { ko: "초보자", en: "a beginner", tags: ["person"], identity: true },
];

const nouns: Noun[] = [
  { ko: "커피", en: "coffee", tags: ["drink"] },
  { ko: "물", en: "water", tags: ["drink"] },
  { ko: "책", en: "a book", tags: ["book", "thing", "buyable"] },
  { ko: "영화", en: "a movie", tags: ["movie", "media", "thing", "buyable"] },
  { ko: "한국 음식", en: "Korean food", tags: ["food", "buyable"] },
  { ko: "숙제", en: "homework", tags: ["study"] },
  { ko: "한국어", en: "Korean", tags: ["study", "language"] },
  { ko: "시간", en: "time", tags: ["abstract"] },
  { ko: "돈", en: "money", tags: ["abstract"] },
  { ko: "우산", en: "an umbrella", tags: ["thing", "buyable"] },
  { ko: "음악", en: "music", tags: ["music", "thing"] },
];

const actions: Action[] = [
  {
    dictionary: "마시다",
    objectTags: ["drink"],
    en: "drink",
    enPast: "drank",
    enGerund: "drinking",
    present: "마셔요",
    past: "마셨어요",
    politeStem: "마셔",
    stem: "마시",
    lForm: "마실",
    pastMod: "마신",
    presentMod: "마시는",
    ifForm: "마시면",
    command: "마시세요",
  },
  {
    dictionary: "먹다",
    objectTags: ["food"],
    en: "eat",
    enPast: "ate",
    enGerund: "eating",
    present: "먹어요",
    past: "먹었어요",
    politeStem: "먹어",
    stem: "먹",
    lForm: "먹을",
    pastMod: "먹은",
    presentMod: "먹는",
    ifForm: "먹으면",
    command: "먹으세요",
  },
  {
    dictionary: "읽다",
    objectTags: ["book"],
    en: "read",
    enPast: "read",
    enGerund: "reading",
    present: "읽어요",
    past: "읽었어요",
    politeStem: "읽어",
    stem: "읽",
    lForm: "읽을",
    pastMod: "읽은",
    presentMod: "읽는",
    ifForm: "읽으면",
    command: "읽으세요",
  },
  {
    dictionary: "보다",
    objectTags: ["movie"],
    en: "watch",
    enPast: "watched",
    enGerund: "watching",
    present: "봐요",
    past: "봤어요",
    politeStem: "봐",
    stem: "보",
    lForm: "볼",
    pastMod: "본",
    presentMod: "보는",
    ifForm: "보면",
    command: "보세요",
  },
  {
    dictionary: "사다",
    objectTags: ["buyable", "drink", "food"],
    en: "buy",
    enPast: "bought",
    enGerund: "buying",
    present: "사요",
    past: "샀어요",
    politeStem: "사",
    stem: "사",
    lForm: "살",
    pastMod: "산",
    presentMod: "사는",
    ifForm: "사면",
    command: "사세요",
  },
  {
    dictionary: "공부하다",
    objectTags: ["language"],
    en: "study",
    enPast: "studied",
    enGerund: "studying",
    present: "공부해요",
    past: "공부했어요",
    politeStem: "공부해",
    stem: "공부하",
    lForm: "공부할",
    pastMod: "공부한",
    presentMod: "공부하는",
    ifForm: "공부하면",
    command: "공부하세요",
  },
];

const adjectives: Adjective[] = [
  {
    dictionary: "맛있다",
    subjectTags: ["food", "drink"],
    en: "delicious",
    present: "맛있어요",
    past: "맛있었어요",
    exclaim: "맛있네요",
    right: "맛있죠?",
    futureGuess: "맛있겠어요",
    connective: "맛있어서",
    since: "맛있으니까",
    but: "맛있지만",
    ifForm: "맛있으면",
    background: "맛있는데",
    becauseYouSee: "맛있거든요",
    asYouKnow: "맛있잖아요",
    evenIf: "맛있어도",
    looks: "맛있어 보여요",
    became: "맛있어졌어요",
    apparently: "맛있나 봐요",
  },
  {
    dictionary: "어렵다",
    subjectTags: ["study"],
    en: "difficult",
    present: "어려워요",
    past: "어려웠어요",
    exclaim: "어렵네요",
    right: "어렵죠?",
    futureGuess: "어렵겠어요",
    connective: "어려워서",
    since: "어려우니까",
    but: "어렵지만",
    ifForm: "어려우면",
    background: "어려운데",
    becauseYouSee: "어렵거든요",
    asYouKnow: "어렵잖아요",
    evenIf: "어려워도",
    looks: "어려워 보여요",
    became: "어려워졌어요",
    apparently: "어렵나 봐요",
  },
  {
    dictionary: "부족하다",
    subjectTags: ["abstract"],
    en: "not enough",
    present: "부족해요",
    past: "부족했어요",
    exclaim: "부족하네요",
    right: "부족하죠?",
    futureGuess: "부족하겠어요",
    connective: "부족해서",
    since: "부족하니까",
    but: "부족하지만",
    ifForm: "부족하면",
    background: "부족한데",
    becauseYouSee: "부족하거든요",
    asYouKnow: "부족하잖아요",
    evenIf: "부족해도",
    looks: "부족해 보여요",
    became: "부족해졌어요",
    apparently: "부족한가 봐요",
  },
];

const times: Extra[] = [
  { kind: "time", ko: "오늘", en: "today", role: "time", tenses: ["present", "future"] },
  { kind: "time", ko: "요즘", en: "these days", role: "time", tenses: ["present"] },
  { kind: "time", ko: "지금", en: "right now", role: "time", tenses: ["present"] },
  { kind: "time", ko: "어제", en: "yesterday", role: "time", tenses: ["past"] },
  { kind: "time", ko: "이미", en: "already", role: "time", tenses: ["past"] },
  { kind: "time", ko: "내일", en: "tomorrow", role: "time", tenses: ["future"] },
  { kind: "time", ko: "곧", en: "soon", role: "time", tenses: ["future"] },
];

const frequencies: Extra[] = [
  { kind: "frequency", ko: "자주", en: "often", role: "frequency" },
  { kind: "frequency", ko: "가끔", en: "sometimes", role: "frequency" },
  { kind: "frequency", ko: "항상", en: "always", role: "frequency" },
];

const degrees: Extra[] = [
  { kind: "degree", ko: "정말", en: "really", role: "degree" },
  { kind: "degree", ko: "진짜", en: "seriously/really", role: "degree" },
  { kind: "degree", ko: "너무", en: "very/too", role: "degree" },
  { kind: "degree", ko: "조금", en: "a little", role: "degree" },
];

const quantifiers: Extra[] = [
  { kind: "quantifier", ko: "조금", en: "a little", role: "quantifier", tags: ["drink", "abstract"] },
];

const directions: Extra[] = [
  { kind: "direction", ko: "왼쪽으로", en: "to the left", role: "direction" },
  { kind: "direction", ko: "오른쪽으로", en: "to the right", role: "direction" },
  { kind: "direction", ko: "직진", en: "straight", role: "direction" },
  { kind: "direction", ko: "이쪽으로", en: "this way", role: "direction" },
  { kind: "direction", ko: "그쪽으로", en: "that way", role: "direction" },
];

const decoyTexts = [
  { text: "아직", gloss: "still / yet", role: "time" },
  { text: "전혀", gloss: "not at all", role: "frequency" },
  { text: "매우", gloss: "very", role: "degree" },
  { text: "아무것도", gloss: "nothing", role: "indefinite" },
  { text: "어디나", gloss: "everywhere", role: "indefinite" },
  { text: "주세요", gloss: "please give me", role: "predicate" },
  { text: "아니에요", gloss: "is not", role: "predicate" },
  { text: "없어요", gloss: "does not exist / do not have", role: "predicate" },
];

const places: LabPlace[] = [
  { ko: "카페에", en: "to a cafe" },
  { ko: "학교에", en: "to school" },
  { ko: "집에", en: "home" },
];

function isActionForms(
  forms: PatternLabWord["forms"]
): forms is PatternLabActionForms {
  return Boolean(forms && "politeStem" in forms && "presentModifier" in forms);
}

function isAdjectiveForms(
  forms: PatternLabWord["forms"]
): forms is PatternLabAdjectiveForms {
  return Boolean(forms && "futureGuess" in forms && "becauseYouSee" in forms);
}

function createPools(patternLabWords?: PatternLabWord[]): GeneratorPools {
  if (!patternLabWords || patternLabWords.length === 0) {
    return {
      subjects,
      nouns,
      identityNouns,
      actions,
      adjectives,
      times,
      frequencies,
      degrees,
      quantifiers,
      directions,
      places,
      decoys: decoyTexts,
      sourceLabel: "Using starter Pattern Lab rows because the Pattern Lab table is still loading or empty.",
    };
  }

  const enabledWords = patternLabWords.filter((word) => word.enabled);
  const patternSubjects: Subject[] = enabledWords
    .filter((word) => word.kind === "subject")
    .map((word) => ({ ko: word.korean, en: word.english }));
  const patternNouns: Noun[] = enabledWords
    .filter((word) => word.kind === "noun")
    .map((word) => ({
      id: word.id,
      ko: word.korean,
      en: word.english,
      tags: word.tags,
      nounType: word.nounType,
      comparableGroup: word.comparableGroup,
      canPossess: word.canPossess,
      identity: word.identityNoun,
      naturalAsRequestItem: word.naturalAsRequestItem,
      objectParticleForm: word.objectParticleForm ?? word.koreanWithParticle,
      subjectParticleForm: word.subjectParticleForm,
      topicParticleForm: word.topicParticleForm,
      safePatterns: word.safePatterns,
      blockedPatterns: word.blockedPatterns,
      safeActionIds: word.safeActionIds,
      blockedActionIds: word.blockedActionIds,
      safeAdjectiveIds: word.safeAdjectiveIds,
      blockedAdjectiveIds: word.blockedAdjectiveIds,
    }));
  const patternIdentityNouns = patternNouns.filter((word) => word.identity);
  const patternActions: Action[] = enabledWords
    .filter((word) => word.kind === "action" && isActionForms(word.forms))
    .map((word) => {
      const forms = word.forms as PatternLabActionForms;

      return {
        id: word.id,
        dictionary: word.korean,
        actionFrame: word.actionFrame,
        objectTags: word.objectTags ?? [],
        en: word.english,
        enPast: word.englishPast ?? word.english,
        enGerund: word.englishGerund ?? word.english,
        present: forms.present,
        past: forms.past,
        politeStem: forms.politeStem,
        stem: forms.stem,
        lForm: forms.lForm,
        pastMod: forms.pastModifier,
        presentMod: forms.presentModifier,
        ifForm: forms.ifForm,
        command: forms.command,
        safePatterns: word.safePatterns,
        blockedPatterns: word.blockedPatterns,
        safeObjectNounIds: word.safeObjectNounIds,
        blockedObjectNounIds: word.blockedObjectNounIds,
        noObject:
          word.noObject ??
          ["intransitive", "fixed-subject", "weather"].includes(word.actionFrame ?? ""),
        fixedSubject:
          word.fixedSubjectKorean && word.fixedSubjectEnglish
            ? { ko: word.fixedSubjectKorean, en: word.fixedSubjectEnglish }
            : undefined,
      };
    });
  const patternAdjectives: Adjective[] = enabledWords
    .filter((word) => word.kind === "adjective" && isAdjectiveForms(word.forms))
    .map((word) => {
      const forms = word.forms as PatternLabAdjectiveForms;

      return {
        id: word.id,
        dictionary: word.korean,
        subjectTags: word.subjectTags ?? word.tags,
        en: word.english,
        present: forms.present,
        past: forms.past,
        exclaim: forms.exclaim,
        right: forms.right,
        futureGuess: forms.futureGuess,
        connective: forms.connective,
        since: forms.since,
        but: forms.but,
        ifForm: forms.ifForm,
        background: forms.background,
        becauseYouSee: forms.becauseYouSee,
        asYouKnow: forms.asYouKnow,
        evenIf: forms.evenIf,
        looks: forms.looks,
        became: forms.became,
        apparently: forms.apparently,
        safePatterns: word.safePatterns,
        blockedPatterns: word.blockedPatterns,
        safeSubjectNounIds: word.safeSubjectNounIds,
        blockedSubjectNounIds: word.blockedSubjectNounIds,
      };
    });
  const patternExtras: Extra[] = enabledWords
    .filter((word) => word.kind === "extra" && word.extraKind)
    .map((word) => ({
      kind: word.extraKind as ExtraKind,
      ko: word.korean,
      en: word.english,
      role: word.extraKind ?? "extra",
      tenses: word.tenseTags,
      tags: word.tags,
      safePatterns: word.safePatterns,
      blockedPatterns: word.blockedPatterns,
    }));
  const patternTimes = patternExtras.filter((extra) => extra.kind === "time");
  const patternFrequencies = patternExtras.filter((extra) => extra.kind === "frequency");
  const patternDegrees = patternExtras.filter((extra) => extra.kind === "degree");
  const patternQuantifiers = patternExtras.filter((extra) => extra.kind === "quantifier");
  const patternDirections = patternExtras.filter((extra) => extra.kind === "direction");
  const patternPlaces: LabPlace[] = enabledWords
    .filter((word) => word.kind === "place")
    .map((word) => ({ ko: word.korean, en: word.english }));
  const patternDecoys: DecoyPiece[] = enabledWords
    .filter((word) => word.kind === "decoy")
    .map((word) => ({
      text: word.korean,
      gloss: word.english,
      role: word.extraKind ?? "decoy",
    }));
  const isUsingFallback =
    patternSubjects.length === 0 ||
    patternNouns.length === 0 ||
    patternIdentityNouns.length === 0 ||
    patternActions.length === 0 ||
    patternAdjectives.length === 0 ||
    patternTimes.length === 0 ||
    patternFrequencies.length === 0 ||
    patternDegrees.length === 0 ||
    patternQuantifiers.length === 0 ||
    patternDirections.length === 0 ||
    patternPlaces.length === 0 ||
    patternDecoys.length === 0;

  return {
    subjects: patternSubjects.length > 0 ? patternSubjects : subjects,
    nouns: patternNouns.length > 0 ? patternNouns : nouns,
    identityNouns: patternIdentityNouns.length > 0 ? patternIdentityNouns : identityNouns,
    actions: patternActions.length > 0 ? patternActions : actions,
    adjectives: patternAdjectives.length > 0 ? patternAdjectives : adjectives,
    times: patternTimes.length > 0 ? patternTimes : times,
    frequencies: patternFrequencies.length > 0 ? patternFrequencies : frequencies,
    degrees: patternDegrees.length > 0 ? patternDegrees : degrees,
    quantifiers: patternQuantifiers.length > 0 ? patternQuantifiers : quantifiers,
    directions: patternDirections.length > 0 ? patternDirections : directions,
    places: patternPlaces.length > 0 ? patternPlaces : places,
    decoys: patternDecoys.length > 0 ? patternDecoys : decoyTexts,
    sourceLabel: isUsingFallback
      ? `Loaded ${enabledWords.length} Pattern Lab rows. Some required pools are using starter fallback.`
      : `Using Pattern Lab table rows only: ${enabledWords.length} enabled rows.`,
  };
}

function hasBatchim(text: string): boolean {
  const last = text.trim().charCodeAt(text.trim().length - 1);
  if (last < 0xac00 || last > 0xd7a3) return false;
  return (last - 0xac00) % 28 !== 0;
}

function particle(noun: string, withBatchim: string, withoutBatchim: string): string {
  return `${noun}${hasBatchim(noun) ? withBatchim : withoutBatchim}`;
}

function objectForm(noun: string): string {
  return particle(noun, "을", "를");
}

function subjectForm(noun: string): string {
  return particle(noun, "이", "가");
}

function nounObjectForm(noun: Noun): string {
  return noun.objectParticleForm ?? objectForm(noun.ko);
}

function nounSubjectForm(noun: Noun): string {
  return noun.subjectParticleForm ?? subjectForm(noun.ko);
}

function nounTopicForm(noun: Noun): string {
  return noun.topicParticleForm ?? particle(noun.ko, "은", "는");
}

function identityForm(noun: string): string {
  return particle(noun, "이에요", "예요");
}

function notIdentityForm(noun: string): string {
  return `${particle(noun, "이", "가")} 아니에요`;
}

function choice<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function allowsPattern(
  item: { safePatterns?: number[]; blockedPatterns?: number[] },
  patternId: number
): boolean {
  if (item.safePatterns && item.safePatterns.length > 0) {
    return item.safePatterns.includes(patternId);
  }

  return !(item.blockedPatterns ?? []).includes(patternId);
}

function allowedForPattern<T extends { safePatterns?: number[]; blockedPatterns?: number[] }>(
  items: T[],
  patternId: number
): T[] {
  return items.filter((item) => allowsPattern(item, patternId));
}

function patternPool<T extends { safePatterns?: number[]; blockedPatterns?: number[] }>(
  items: T[],
  patternId: number,
  fallback: T[]
): T[] {
  const matches = allowedForPattern(items, patternId);
  return matches.length > 0 ? matches : fallback;
}

function shuffle<T>(items: T[]): T[] {
  return [...items].sort(() => Math.random() - 0.5);
}

function piece(sequence: number, role: string, text: string, gloss: string): PuzzlePiece {
  return {
    id: `${sequence}-${role}-${text}`,
    text,
    gloss,
    role,
  };
}

function subject(ctx: BuildContext): Subject {
  return ctx.settings.pronoun ? choice(ctx.pools.subjects) : ctx.pools.subjects[0];
}

function extrasFor(
  ctx: BuildContext,
  allowed: ExtraKind[],
  tense: "present" | "past" | "future" = "present",
  maxExtras = 1,
  patternId?: number
): Extra[] {
  const candidates: Extra[] = [];

  if (allowed.includes("time") && ctx.settings.time && Math.random() > 0.25) {
    const tenseMatches = ctx.pools.times.filter(
      (item) =>
        (!item.tenses || item.tenses.includes(tense)) &&
        (!patternId || allowsPattern(item, patternId))
    );
    if (tenseMatches.length > 0) candidates.push(choice(tenseMatches));
  }

  if (allowed.includes("frequency") && ctx.settings.frequency && Math.random() > 0.45) {
    const frequencyMatches = patternId
      ? allowedForPattern(ctx.pools.frequencies, patternId)
      : ctx.pools.frequencies;
    if (frequencyMatches.length > 0) candidates.push(choice(frequencyMatches));
  }

  if (allowed.includes("degree") && ctx.settings.degree && Math.random() > 0.4) {
    const degreeMatches = patternId
      ? allowedForPattern(ctx.pools.degrees, patternId)
      : ctx.pools.degrees;
    if (degreeMatches.length > 0) candidates.push(choice(degreeMatches));
  }

  if (allowed.includes("direction") && ctx.settings.direction && Math.random() > 0.35) {
    const directionMatches = patternId
      ? allowedForPattern(ctx.pools.directions, patternId)
      : ctx.pools.directions;
    if (directionMatches.length > 0) candidates.push(choice(directionMatches));
  }

  return shuffle(candidates).slice(0, maxExtras);
}

function compatibleNouns(ctx: BuildContext, tags: string[], patternId?: number): Noun[] {
  const matches = ctx.pools.nouns.filter(
    (noun) =>
      noun.tags.some((tag) => tags.includes(tag)) &&
      isNaturalForRequestedTags(noun, tags) &&
      (!patternId || allowsPattern(noun, patternId))
  );
  return matches.length > 0
    ? matches
    : nouns.filter(
        (noun) =>
          noun.tags.some((tag) => tags.includes(tag)) &&
          isNaturalForRequestedTags(noun, tags)
      );
}

function hasAny(values?: string[]): boolean {
  return Boolean(values && values.length > 0);
}

function nounKey(noun: Noun): string {
  return noun.id ?? noun.ko;
}

function actionKey(action: Action): string {
  return action.id ?? action.dictionary;
}

function adjectiveKey(adjective: Adjective): string {
  return adjective.id ?? adjective.dictionary;
}

function isAllowedByRelation(
  targetId: string,
  safeIds?: string[],
  blockedIds?: string[]
): boolean {
  if (hasAny(safeIds) && !safeIds?.includes(targetId)) return false;
  if (blockedIds?.includes(targetId)) return false;
  return true;
}

function nounMatchesAction(noun: Noun, action: Action): boolean {
  return (
    isAllowedByRelation(nounKey(noun), action.safeObjectNounIds, action.blockedObjectNounIds) &&
    isAllowedByRelation(actionKey(action), noun.safeActionIds, noun.blockedActionIds)
  );
}

function nounMatchesAdjective(noun: Noun, adjective: Adjective): boolean {
  return (
    isAllowedByRelation(nounKey(noun), adjective.safeSubjectNounIds, adjective.blockedSubjectNounIds) &&
    isAllowedByRelation(adjectiveKey(adjective), noun.safeAdjectiveIds, noun.blockedAdjectiveIds)
  );
}

function compatibleActionNouns(ctx: BuildContext, action: Action, patternId?: number): Noun[] {
  const matches = ctx.pools.nouns.filter(
    (noun) =>
      noun.tags.some((tag) => action.objectTags.includes(tag)) &&
      isNaturalForRequestedTags(noun, action.objectTags) &&
      nounMatchesAction(noun, action) &&
      (!patternId || allowsPattern(noun, patternId))
  );

  return matches.length > 0 ? matches : compatibleNouns(ctx, action.objectTags, patternId);
}

function compatibleAdjectiveNouns(
  ctx: BuildContext,
  adjective: Adjective,
  patternId?: number
): Noun[] {
  const matches = ctx.pools.nouns.filter(
    (noun) =>
      noun.tags.some((tag) => adjective.subjectTags.includes(tag)) &&
      isNaturalForRequestedTags(noun, adjective.subjectTags) &&
      nounMatchesAdjective(noun, adjective) &&
      (!patternId || allowsPattern(noun, patternId))
  );

  return matches.length > 0 ? matches : compatibleNouns(ctx, adjective.subjectTags, patternId);
}

function isNaturalForRequestedTags(noun: Noun, requestedTags: string[]): boolean {
  const isActivityLike = noun.tags.some((tag) => ["activity", "chore", "task"].includes(tag));
  const requestedActivity = requestedTags.some((tag) => ["activity", "chore", "task"].includes(tag));
  const requestedTasteSubject = requestedTags.some((tag) => ["food", "drink"].includes(tag));

  if (isActivityLike && !requestedActivity) return false;
  if (requestedTasteSubject && isActivityLike) return false;

  return true;
}

function tangibleNouns(ctx: BuildContext): Noun[] {
  const matches = ctx.pools.nouns.filter(
    (noun) => !noun.tags.includes("abstract") && !noun.tags.includes("study")
  );

  return matches.length > 0 ? matches : ctx.pools.nouns;
}

function requestableNouns(ctx: BuildContext): Noun[] {
  const matches = ctx.pools.nouns.filter(
    (noun) => noun.naturalAsRequestItem && allowsPattern(noun, 5)
  );

  return matches.length > 0 ? matches : nouns.filter((noun) => noun.tags.includes("buyable"));
}

function possessibleNouns(ctx: BuildContext): Noun[] {
  const blockedTags = ["place", "destination", "path", "weather"];
  const matches = ctx.pools.nouns.filter(
    (noun) =>
      allowsPattern(noun, 3) &&
      noun.canPossess !== false &&
      !noun.tags.some((tag) => blockedTags.includes(tag))
  );

  return matches.length > 0
    ? matches
    : nouns.filter(
        (noun) =>
          noun.canPossess !== false &&
          !noun.tags.some((tag) => blockedTags.includes(tag))
      );
}

function comparisonCategory(noun: Noun): string {
  if (noun.comparableGroup) return noun.comparableGroup;
  if (noun.tags.some((tag) => ["food", "drink"].includes(tag))) return "consumable";
  if (noun.tags.some((tag) => ["book", "movie", "music", "language"].includes(tag))) return "media";
  if (noun.tags.some((tag) => ["time", "season", "day"].includes(tag))) return "time";
  if (noun.tags.includes("transportation")) return "transportation";
  if (noun.tags.includes("person")) return "person";
  if (noun.tags.includes("place")) return "place";
  if (noun.tags.includes("thing")) return "thing";

  return "other";
}

function comparisonNouns(ctx: BuildContext): Noun[] {
  const blockedTags = ["activity", "chore", "task", "abstract", "path", "destination", "weather"];
  const matches = ctx.pools.nouns.filter(
    (noun) =>
      allowsPattern(noun, 52) &&
      !noun.tags.some((tag) => blockedTags.includes(tag))
  );

  return matches.length > 1 ? matches : nouns.filter((noun) => allowsPattern(noun, 52));
}

function pairedComparisonNoun(first: Noun, candidates: Noun[]): Noun {
  const category = comparisonCategory(first);
  const matches = candidates.filter(
    (noun) => noun.ko !== first.ko && comparisonCategory(noun) === category
  );
  const fallback = candidates.filter((noun) => noun.ko !== first.ko);

  return choice(matches.length > 0 ? matches : fallback);
}

function comparisonPair(ctx: BuildContext): { first: Noun; second: Noun } {
  const candidates = comparisonNouns(ctx);
  const pairable = candidates.filter((noun) => {
    const category = comparisonCategory(noun);
    return candidates.some(
      (other) => other.ko !== noun.ko && comparisonCategory(other) === category
    );
  });
  const first = choice(pairable.length > 0 ? pairable : candidates);

  return { first, second: pairedComparisonNoun(first, candidates) };
}

function nounPhrase(
  ctx: BuildContext,
  noun: Noun,
  form: "object" | "subject" | "plain" = "object"
): { pieces: PuzzlePiece[]; english: string; korean: string } {
  const compatibleQuantifiers = ctx.pools.quantifiers.filter(
    (item) => ctx.settings.quantifier && item.tags?.some((tag) => noun.tags.includes(tag))
  );
  const quantifier = compatibleQuantifiers.length > 0 && Math.random() > 0.55 ? choice(compatibleQuantifiers) : null;
  const nounText =
    form === "object" ? nounObjectForm(noun) : form === "subject" ? nounSubjectForm(noun) : noun.ko;

  return {
    pieces: [
      ...(quantifier ? [piece(ctx.sequence, "quantifier", quantifier.ko, quantifier.en)] : []),
      piece(ctx.sequence, "noun", nounText, noun.en),
    ],
    english: `${quantifier ? `${quantifier.en} ` : ""}${noun.en}`,
    korean: `${quantifier ? `${quantifier.ko} ` : ""}${nounText}`,
  };
}

function actionNoun(ctx: BuildContext, action: Action, patternId?: number): ReturnType<typeof nounPhrase> {
  if (action.noObject) {
    return { pieces: [], english: "", korean: "" };
  }

  return nounPhrase(ctx, choice(compatibleActionNouns(ctx, action, patternId)), "object");
}

function leadPieces(ctx: BuildContext, subj: Subject, extras: Extra[]): PuzzlePiece[] {
  return [
    piece(ctx.sequence, "subject", subj.ko, subj.en),
    ...extras.map((extra) => piece(ctx.sequence, extra.role, extra.ko, extra.en)),
  ];
}

function englishLead(subj: Subject, extras: Extra[]): string {
  return [subj.en, ...extras.map((extra) => extra.en)].join(" ");
}

function capitalize(text: string): string {
  return text.length === 0 ? text : `${text[0].toUpperCase()}${text.slice(1)}`;
}

function cleanNounArticle(noun: string): string {
  if (noun.startsWith("a little ")) return noun;
  return noun.replace(/^(a|an)\s+/i, "the ");
}

function pluralIdentity(noun: string): string {
  if (!noun.startsWith("a ")) return noun;

  const bare = noun.slice(2);
  if (bare.endsWith("s")) return bare;
  return `${bare}s`;
}

function beVerb(subj: Subject): string {
  if (["it", "he", "she"].includes(subj.en)) return "is";
  return subj.en === "I" ? "am" : "are";
}

function thirdPersonPresent(predicate: string): string {
  const [verb, ...rest] = predicate.split(" ");
  const suffix = rest.length > 0 ? ` ${rest.join(" ")}` : "";

  if (verb === "have") return `has${suffix}`;
  if (verb === "do") return `does${suffix}`;
  if (/(s|sh|ch|x|z|o)$/.test(verb)) return `${verb}es${suffix}`;
  if (/[^aeiou]y$/.test(verb)) return `${verb.slice(0, -1)}ies${suffix}`;

  return `${verb}s${suffix}`;
}

function splitExtras(extras: Extra[]) {
  return {
    time: extras.find((extra) => extra.kind === "time"),
    frequency: extras.find((extra) => extra.kind === "frequency"),
    degree: extras.find((extra) => extra.kind === "degree"),
    direction: extras.find((extra) => extra.kind === "direction"),
  };
}

function formatEnglishAction(
  subj: Subject,
  predicate: string,
  object: string,
  extras: Extra[] = []
): string {
  const { time, frequency, degree, direction } = splitExtras(extras);
  const opener = time ? `${capitalize(time.en)}, ` : "";
  const subjectPredicate =
    predicate.startsWith("am ") && subj.en !== "I"
      ? `${beVerb(subj)} ${predicate.slice(3)}`
      : predicate;
  if (predicate.startsWith("am ")) {
    const progressive = subj.en === "I" ? predicate : subjectPredicate;
    const verbParts = [progressive.split(" ")[0], frequency?.en, degree?.en !== "a little" ? degree?.en : null, progressive.split(" ").slice(1).join(" ")]
      .filter(Boolean)
      .join(" ");
    const afterProgressiveObject = degree?.en === "a little" ? " a little" : "";
    const middle = [subj.en, verbParts, object, direction?.en].filter(Boolean).join(" ");

    return `${opener}${opener ? middle : capitalize(middle)}${afterProgressiveObject}.`;
  }
  const beforeVerb = [frequency?.en, degree?.en !== "a little" ? degree?.en : null]
    .filter(Boolean)
    .join(" ");
  const afterObject = degree?.en === "a little" ? " a little" : "";
  const naturalPredicate =
    subj.en === "it" && !subjectPredicate.includes(" ")
      ? thirdPersonPresent(subjectPredicate)
      : subj.en === "it" && !/^(will|can|can't|must|may|should|have to|had better)\b/.test(subjectPredicate)
        ? thirdPersonPresent(subjectPredicate)
        : subjectPredicate;
  const middle = [subj.en, beforeVerb, naturalPredicate, object, direction?.en].filter(Boolean).join(" ");

  return `${opener}${opener ? middle : capitalize(middle)}${afterObject}.`;
}

function formatEnglishIdentity(subj: Subject, noun: string, isNegative = false): string {
  const complement = subj.en === "I" ? noun : pluralIdentity(noun);
  return `${capitalize(subj.en)} ${beVerb(subj)} ${isNegative ? "not " : ""}${complement}.`;
}

function formatEnglishPossession(
  subj: Subject,
  noun: string,
  hasThing: boolean,
  extras: Extra[] = []
): string {
  const { time } = splitExtras(extras);
  const opener = time ? `${capitalize(time.en)}, ` : "";
  return `${opener}${opener ? subj.en : capitalize(subj.en)} ${hasThing ? "have" : "do not have"} ${noun}.`;
}

function formatEnglishAdjective(
  noun: string,
  adjectivePhrase: string,
  extras: Extra[] = []
): string {
  const { time, degree } = splitExtras(extras);
  const opener = time ? `${capitalize(time.en)}, ` : "";
  const degreeText = degree ? `${degree.en} ` : "";
  const subject = opener ? noun : capitalize(noun);

  if (adjectivePhrase.startsWith("is ")) {
    return `${opener}${subject} is ${degreeText}${adjectivePhrase.slice(3)}`;
  }

  return `${opener}${subject} ${degreeText}${adjectivePhrase}`;
}

function formatConnectorLead(connector: string, object: string): string {
  const cleanObject = cleanNounArticle(object);

  if (!cleanObject) return connector;

  if (connector.includes(",")) {
    return connector.replace(",", ` ${cleanObject},`);
  }

  return `${connector} ${cleanObject}`;
}

function makeCard(
  ctx: BuildContext,
  pattern: ConversationPattern,
  englishTarget: string,
  answerPieces: PuzzlePiece[],
  explanation: string,
  extras: Extra[] = []
): GeneratedPatternCard {
  const answerTexts = new Set(answerPieces.map((item) => item.text));
  const decoys = shuffle(ctx.pools.decoys)
    .filter((item) => !answerTexts.has(item.text))
    .slice(0, 4)
    .map((item, index) => ({
      id: `${ctx.sequence}-decoy-${index}-${item.text}`,
      text: item.text,
      gloss: item.gloss,
      role: item.role,
    }));

  return {
    pattern,
    englishTarget,
    answerPieces,
    bankPieces: shuffle([...answerPieces, ...decoys]),
    explanation,
    extrasUsed: extras.map((extra) => `${extra.ko} = ${extra.en}`),
    sourceLabel: ctx.pools.sourceLabel,
  };
}

function verbPredicate(action: Action, id: number): { ko: string; en: string; tense: "present" | "past" | "future" } {
  switch (id) {
    case 6:
      return { ko: action.present, en: action.en, tense: "present" };
    case 7:
      return { ko: action.past, en: action.enPast, tense: "past" };
    case 8:
      return { ko: `${action.lForm} 거예요`, en: `will ${action.en}`, tense: "future" };
    case 9:
      return { ko: `${action.stem}고 싶어요`, en: `want to ${action.en}`, tense: "present" };
    case 10:
      return { ko: `${action.stem}고 있어요`, en: `am ${action.enGerund}`, tense: "present" };
    case 11:
      return { ko: `못 ${action.present}`, en: `can't ${action.en}`, tense: "present" };
    case 12:
      return { ko: `${action.politeStem}야 해요`, en: `have to ${action.en}`, tense: "present" };
    case 13:
      return { ko: `${action.politeStem}도 돼요?`, en: `may ${action.en}`, tense: "present" };
    case 14:
      return { ko: `${action.ifForm} 안 돼요`, en: `must not ${action.en}`, tense: "present" };
    case 15:
      return { ko: `${action.stem}지 마세요`, en: `don't ${action.en}`, tense: "present" };
    case 16:
      return { ko: action.command, en: `please ${action.en}`, tense: "present" };
    case 17:
      return { ko: `${action.politeStem} 주세요`, en: `please ${action.en} for me`, tense: "present" };
    case 18:
      return { ko: `${action.politeStem} 봐요`, en: `try to ${action.en}`, tense: "present" };
    case 19:
      return { ko: `${action.lForm}까요?`, en: `shall we ${action.en}`, tense: "future" };
    case 20:
      return { ko: `${action.lForm}게요`, en: `will ${action.en}`, tense: "future" };
    case 21:
      return { ko: `${action.stem}려고 해요`, en: `plan to ${action.en}`, tense: "future" };
    case 31:
      return { ko: `${action.lForm}래요?`, en: `want to ${action.en}`, tense: "future" };
    case 35:
      return { ko: `${action.pastMod} 적이 있어요`, en: `have experience ${action.enGerund}`, tense: "past" };
    case 36:
      return { ko: `${action.politeStem} 봤어요`, en: `have tried ${action.enGerund}`, tense: "past" };
    case 37:
      return { ko: `${action.presentMod} 것 같아요`, en: `seem to be ${action.enGerund}`, tense: "present" };
    case 39:
      return { ko: `${action.stem}기로 했어요`, en: `decided to ${action.en}`, tense: "past" };
    case 40:
      return { ko: `${action.stem}게 됐어요`, en: `ended up ${action.enGerund}`, tense: "past" };
    case 41:
      return { ko: `${action.politeStem} 버렸어요`, en: `completely ${action.enPast}`, tense: "past" };
    case 46:
      return { ko: `${action.pastMod} 지 일 년 됐어요`, en: `it has been a year since ${action.enGerund}`, tense: "past" };
    case 47:
      return { ko: `${action.lForm} 줄 알아요`, en: `know how to ${action.en}`, tense: "present" };
    case 54:
      return { ko: `${action.stem}기 시작했어요`, en: `started ${action.enGerund}`, tense: "past" };
    case 58:
      return { ko: `${action.lForm} 뻔했어요`, en: `almost ${action.enPast}`, tense: "past" };
    case 59:
      return { ko: `${action.presentMod} 게 좋겠어요`, en: `had better ${action.en}`, tense: "present" };
    default:
      return { ko: action.present, en: action.en, tense: "present" };
  }
}

function buildVerbCard(ctx: BuildContext, pattern: ConversationPattern): GeneratedPatternCard {
  const action = choice(patternPool(ctx.pools.actions, pattern.id, actions));
  const subj =
    action.fixedSubject
      ? action.fixedSubject
      : pattern.id === 13
      ? { ko: "제가", en: "I" }
      : pattern.id === 19
        ? { ko: "우리", en: "we" }
        : subject(ctx);
  const object = actionNoun(ctx, action, pattern.id);
  const predicate = verbPredicate(action, pattern.id);
  const isCommand = [15, 16, 17].includes(pattern.id);
  const allowedExtras: ExtraKind[] = [11, 14, 59].includes(pattern.id)
    ? ["time"]
    : action.actionFrame === "motion"
      ? ["time", "frequency", "direction"]
      : ["time", "frequency"];
  const extras = isCommand ? [] : extrasFor(ctx, allowedExtras, predicate.tense, 1, pattern.id);
  const objectEnglish = cleanNounArticle(object.english);
  const predicateObject = [predicate.en, objectEnglish].filter(Boolean).join(" ");
  const actionObject = [action.en, objectEnglish].filter(Boolean).join(" ");
  const pastObject = [action.enPast, objectEnglish].filter(Boolean).join(" ");
  const pieces = [
    ...(isCommand ? [] : leadPieces(ctx, subj, extras)),
    ...object.pieces,
    piece(ctx.sequence, "predicate", predicate.ko, pattern.coreMeaning),
  ];
  const target = isCommand
    ? pattern.id === 17
      ? `Please ${actionObject} for me.`
      : `${capitalize(predicateObject)}.`
    : pattern.id === 19
      ? `Shall we ${[predicate.en.replace("shall we ", ""), objectEnglish].filter(Boolean).join(" ")}?`
      : pattern.id === 35
        ? `${capitalize(subj.en)} have ${pastObject} before.`
      : pattern.id === 46
        ? `It has been a year since ${subj.en} ${pastObject}.`
      : formatEnglishAction(subj, predicate.en, objectEnglish, extras);

  return makeCard(
    ctx,
    pattern,
    target,
    pieces,
    `Build the sentence around ${pattern.koreanPattern}. Korean usually places the object before the verb ending.`,
    extras
  );
}

function buildNounCard(ctx: BuildContext, pattern: ConversationPattern): GeneratedPatternCard {
  const subj = subject(ctx);
  const nounPool =
    pattern.id <= 2
      ? ctx.pools.identityNouns
      : pattern.id === 3
        ? possessibleNouns(ctx)
        : ctx.pools.nouns;
  const nounFallback =
    pattern.id <= 2
      ? identityNouns
      : pattern.id === 3
        ? possessibleNouns({ ...ctx, pools: { ...ctx.pools, nouns } })
        : nouns;
  const noun = choice(patternPool(nounPool, pattern.id, nounFallback));
  const extras = extrasFor(ctx, pattern.id === 3 ? ["time"] : [], "present", 1, pattern.id);
  let predicateText = identityForm(noun.ko);
  let target = formatEnglishIdentity(subj, noun.en);
  let roleGloss = "am / is / are";

  if (pattern.id === 2) {
    predicateText = notIdentityForm(noun.ko);
    target = formatEnglishIdentity(subj, noun.en, true);
    roleGloss = "am not / is not";
  }

  if (pattern.id === 3) {
    const hasThing = Math.random() > 0.45;
    predicateText = hasThing ? "있어요" : "없어요";
    target = formatEnglishPossession(subj, noun.en, hasThing, extras);
    roleGloss = hasThing ? "have / there is" : "do not have / there is not";
    return makeCard(
      ctx,
      pattern,
      target,
      [
        ...leadPieces(ctx, subj, extras),
        piece(ctx.sequence, "noun", nounSubjectForm(noun), noun.en),
        piece(ctx.sequence, "predicate", predicateText, roleGloss),
      ],
      "Use 이/가 before 있어요 or 없어요 for the thing that exists or is possessed.",
      extras
    );
  }

  if (pattern.id === 5) {
    const object = nounPhrase(ctx, choice(requestableNouns(ctx)), "plain");
    return makeCard(
      ctx,
      pattern,
      `Please give me ${object.english}.`,
      [...object.pieces, piece(ctx.sequence, "predicate", "주세요", "please give me")],
      "주세요 attaches after the item being requested.",
      []
    );
  }

  if (pattern.id === 53) {
    const onlyNounPool = tangibleNouns(ctx).filter((item) => allowsPattern(item, pattern.id));
    const onlyNoun = choice(onlyNounPool.length > 0 ? onlyNounPool : tangibleNouns(ctx));
    return makeCard(
      ctx,
      pattern,
      `${capitalize(subj.en)} only have ${cleanNounArticle(onlyNoun.en)}.`,
      [
        piece(ctx.sequence, "subject", subj.ko, subj.en),
        piece(ctx.sequence, "noun", `${onlyNoun.ko}밖에`, `only ${onlyNoun.en}`),
        piece(ctx.sequence, "predicate", "없어요", "have nothing but"),
      ],
      "밖에 pairs with a negative predicate, so 없어요 carries the 'only/nothing but' meaning.",
      []
    );
  }

  return makeCard(
    ctx,
    pattern,
    target,
    [
      ...leadPieces(ctx, subj, extras),
      piece(ctx.sequence, "predicate", predicateText, roleGloss),
    ],
    "이에요 follows a final consonant; 예요 follows a vowel.",
    extras
  );
}

function buildLikeCard(ctx: BuildContext, pattern: ConversationPattern): GeneratedPatternCard {
  const subj = subject(ctx);
  const likedNouns = patternPool(ctx.pools.nouns, pattern.id, nouns);
  const liked = nounPhrase(ctx, choice(likedNouns), "object");
  const extras = extrasFor(ctx, ["degree", "frequency"], "present", 1, pattern.id);

  return makeCard(
    ctx,
    pattern,
    formatEnglishAction(subj, "like", cleanNounArticle(liked.english), extras),
    [
      ...leadPieces(ctx, subj, extras),
      ...liked.pieces,
      piece(ctx.sequence, "predicate", "좋아해요", "like"),
    ],
    "좋아해요 takes the liked thing as an object with 을/를.",
    extras
  );
}

function buildAdjectiveCard(ctx: BuildContext, pattern: ConversationPattern): GeneratedPatternCard {
  const adjective = choice(patternPool(ctx.pools.adjectives, pattern.id, adjectives));
  const noun = choice(compatibleAdjectiveNouns(ctx, adjective, pattern.id));
  const extras = extrasFor(ctx, ["degree", "time"], "present", 1, pattern.id);
  const nounPiece = piece(ctx.sequence, "noun", nounSubjectForm(noun), noun.en);
  let predicateText = adjective.exclaim;
  let adjectivePhrase = `is ${adjective.en}!`;

  if (pattern.id === 24) {
    predicateText = adjective.right;
    adjectivePhrase = `is ${adjective.en}, right?`;
  } else if (pattern.id === 25) {
    predicateText = adjective.futureGuess;
    adjectivePhrase = `must be ${adjective.en}.`;
  } else if (pattern.id === 33) {
    predicateText = adjective.becauseYouSee;
    adjectivePhrase = `is ${adjective.en}, you see.`;
  } else if (pattern.id === 34) {
    predicateText = adjective.asYouKnow;
    adjectivePhrase = `is ${adjective.en}, you know.`;
  } else if (pattern.id === 55) {
    predicateText = adjective.looks;
    adjectivePhrase = `looks ${adjective.en}.`;
  } else if (pattern.id === 56) {
    predicateText = adjective.became;
    adjectivePhrase = `became ${adjective.en}.`;
  } else if (pattern.id === 57) {
    predicateText = adjective.apparently;
    adjectivePhrase = `is apparently ${adjective.en}.`;
  }

  return makeCard(
    ctx,
    pattern,
    formatEnglishAdjective(noun.en, adjectivePhrase, extras),
    [
      ...extras.map((extra) => piece(ctx.sequence, extra.role, extra.ko, extra.en)),
      nounPiece,
      piece(ctx.sequence, "predicate", predicateText, pattern.coreMeaning),
    ],
    `This card uses an adjective form with ${pattern.koreanPattern}.`,
    extras
  );
}

function buildConnectorCard(ctx: BuildContext, pattern: ConversationPattern): GeneratedPatternCard {
  const subj = subject(ctx);
  const action = choice(patternPool(ctx.pools.actions, pattern.id, actions));
  const object = actionNoun(ctx, action, pattern.id);
  const adjective = choice(patternPool(ctx.pools.adjectives, pattern.id, adjectives));
  const adjectiveNoun = choice(compatibleAdjectiveNouns(ctx, adjective, pattern.id));

  if ([26, 27, 28, 29, 32, 49].includes(pattern.id)) {
    const connectorById: Record<number, { ko: string; en: string }> = {
      26: { ko: adjective.connective, en: `is ${adjective.en}, so` },
      27: { ko: adjective.since, en: `is ${adjective.en}, since` },
      28: { ko: adjective.but, en: `is ${adjective.en}, but` },
      29: { ko: adjective.ifForm, en: `is ${adjective.en}, if` },
      32: { ko: adjective.background, en: `is ${adjective.en}, and/but` },
      49: { ko: adjective.evenIf, en: `is ${adjective.en}, even if` },
    };
    const connector = connectorById[pattern.id];

    return makeCard(
      ctx,
      pattern,
      `${capitalize(adjectiveNoun.en)} ${connector.en} ${subj.en} ${action.en} ${object.english}.`,
      [
        piece(ctx.sequence, "noun", nounSubjectForm(adjectiveNoun), adjectiveNoun.en),
        piece(ctx.sequence, "connector", connector.ko, pattern.coreMeaning),
        piece(ctx.sequence, "subject", subj.ko, subj.en),
        ...object.pieces,
        piece(ctx.sequence, "predicate", action.present, action.en),
      ],
      `The connector chunk sets up the reason, contrast, condition, or background before the main action.`,
      []
    );
  }

  const connectorTextById: Record<number, { ko: string; en: string }> = {
    30: { ko: `${action.stem}기 전에`, en: `before ${action.enGerund}` },
    38: { ko: `${action.lForm} 때`, en: `when ${action.enGerund}` },
    42: { ko: `${action.stem}고 나서`, en: `after ${action.enGerund}` },
    43: { ko: `${action.stem}자마자`, en: `as soon as ${action.enGerund}` },
    44: { ko: `${action.stem}면서`, en: `while ${action.enGerund}` },
    45: { ko: `${action.stem}다가`, en: `while ${action.enGerund}` },
    48: { ko: `${action.stem}려면`, en: `if you want to ${action.en}` },
    50: { ko: `${action.presentMod} 동안`, en: `while ${action.enGerund}` },
  };
  const connector = connectorTextById[pattern.id] ?? connectorTextById[30];
  const connectorLead = formatConnectorLead(connector.en, object.english);

  return makeCard(
    ctx,
    pattern,
    `${capitalize(connectorLead)}, ${subj.en} listen to music.`,
    [
      ...object.pieces,
      piece(ctx.sequence, "connector", connector.ko, pattern.coreMeaning),
      piece(ctx.sequence, "subject", subj.ko, subj.en),
      piece(ctx.sequence, "noun", "음악을", "music"),
      piece(ctx.sequence, "predicate", "들어요", "listen"),
    ],
    `This pattern turns the first action into a time, condition, or sequence phrase.`,
    []
  );
}

function buildComparisonCard(ctx: BuildContext, pattern: ConversationPattern): GeneratedPatternCard {
  const subj = subject(ctx);
  const { first, second } = comparisonPair(ctx);

  if (pattern.id === 52) {
    return makeCard(
      ctx,
      pattern,
      `${capitalize(subj.en)} like ${cleanNounArticle(second.en)} more than ${cleanNounArticle(first.en)}.`,
      [
        piece(ctx.sequence, "subject", subj.ko, subj.en),
        piece(ctx.sequence, "comparison", `${first.ko}보다 더`, `more than ${first.en}`),
        piece(ctx.sequence, "noun", nounObjectForm(second), second.en),
        piece(ctx.sequence, "predicate", "좋아해요", "like"),
      ],
      "보다 더 marks the comparison target before the thing being preferred.",
      []
    );
  }

  return makeCard(
    ctx,
    pattern,
    `${capitalize(subj.en)} speak like ${cleanNounArticle(first.en)}.`,
    [
      piece(ctx.sequence, "subject", subj.ko, subj.en),
      piece(ctx.sequence, "comparison", `${first.ko}처럼`, `like ${first.en}`),
      piece(ctx.sequence, "predicate", "말해요", "speak"),
    ],
    "처럼 follows a noun to mean like or similar to that noun.",
    []
  );
}

function buildMotionCard(ctx: BuildContext, pattern: ConversationPattern): GeneratedPatternCard {
  const subj = subject(ctx);
  const action = choice(patternPool(ctx.pools.actions, pattern.id, actions));
  const object = actionNoun(ctx, action, pattern.id);
  const place = choice(ctx.pools.places);

  return makeCard(
    ctx,
    pattern,
    `${capitalize(subj.en)} go to ${[action.en, cleanNounArticle(object.english)].filter(Boolean).join(" ")}.`,
    [
      piece(ctx.sequence, "subject", subj.ko, subj.en),
      piece(ctx.sequence, "place", place.ko, place.en),
      ...object.pieces,
      piece(ctx.sequence, "predicate", `${action.stem}러 가요`, "go to do"),
    ],
    "(으)러 가요 expresses going somewhere for the purpose of doing the verb.",
    []
  );
}

export function generatePatternCard(
  settings: GeneratorSettings,
  sequence = Date.now(),
  patternLabWords?: PatternLabWord[]
): GeneratedPatternCard {
  const pattern = choice(conversationPatterns);
  const ctx = { settings, sequence, pools: createPools(patternLabWords) };

  if (pattern.id === 4) return buildLikeCard(ctx, pattern);
  if (pattern.id === 22) return buildMotionCard(ctx, pattern);
  if (pattern.family === "noun") return buildNounCard(ctx, pattern);
  if (pattern.family === "adjective") return buildAdjectiveCard(ctx, pattern);
  if (pattern.family === "connector") return buildConnectorCard(ctx, pattern);
  if (pattern.family === "comparison") return buildComparisonCard(ctx, pattern);

  return buildVerbCard(ctx, pattern);
}
