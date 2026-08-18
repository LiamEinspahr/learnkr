import { useEffect, useMemo, useState } from "react";
import { auth } from "../../lib/firebase";
import {
  deletePatternLabWord,
  fetchPatternLabWords,
  savePatternLabWord,
  updatePatternLabWord,
} from "../../services/patternLabService";
import type {
  PatternLabActionFrame,
  PatternLabActionForms,
  PatternLabAdjectiveForms,
  PatternLabExtraKind,
  PatternLabNounType,
  PatternLabWord,
  PatternLabWordKind,
} from "../../types/PatternLabWord";
import { conversationPatterns } from "../pattern-lab-page/data/patternGenerator";
import styles from "./PatternLabWordsPage.module.css";

type PatternLabFormValues = {
  kind: PatternLabWordKind;
  korean: string;
  english: string;
  englishPast: string;
  englishGerund: string;
  enabled: boolean;
  tags: string[];
  objectTags: string[];
  subjectTags: string[];
  extraKind: PatternLabExtraKind | "";
  nounType: PatternLabNounType | "";
  comparableGroup: string;
  canPossess: boolean;
  actionFrame: PatternLabActionFrame | "";
  safeActionIds: string[];
  blockedActionIds: string[];
  safeAdjectiveIds: string[];
  blockedAdjectiveIds: string[];
  safeObjectNounIds: string[];
  blockedObjectNounIds: string[];
  safeSubjectNounIds: string[];
  blockedSubjectNounIds: string[];
  tenseTags: ("present" | "past" | "future")[];
  identityNoun: boolean;
  naturalAsRequestItem: boolean;
  objectParticleForm: string;
  subjectParticleForm: string;
  topicParticleForm: string;
  safePatterns: number[];
  blockedPatterns: number[];
  actionForms: PatternLabActionForms;
  adjectiveForms: PatternLabAdjectiveForms;
};

const kindOptions: PatternLabWordKind[] = [
  "subject",
  "noun",
  "action",
  "adjective",
  "extra",
  "place",
  "decoy",
];

const extraKindOptions: PatternLabExtraKind[] = [
  "time",
  "frequency",
  "degree",
  "quantifier",
  "pronoun",
  "direction",
];

const nounTypeOptions: PatternLabNounType[] = [
  "person",
  "place",
  "thing",
  "food",
  "drink",
  "activity",
  "time",
  "abstract",
  "transportation",
  "media",
  "language",
  "money",
  "health",
  "weather",
];

const actionFrameOptions: PatternLabActionFrame[] = [
  "transitive",
  "intransitive",
  "fixed-subject",
  "fixed-object",
  "motion",
  "weather",
];

const comparableGroupOptions = [
  "person",
  "place",
  "thing",
  "food",
  "drink",
  "activity",
  "time",
  "transportation",
  "media",
  "language",
  "money",
  "weather",
];

const tagOptions = [
  "person",
  "people",
  "thing",
  "buyable",
  "abstract",
  "place",
  "time",
  "season",
  "day",
  "food",
  "drink",
  "travel",
  "furniture",
  "structure",
  "room",
  "nature",
  "outdoor",
  "church",
  "school",
  "office",
  "electronics",
  "kitchen",
  "book",
  "movie",
  "music",
  "study",
  "language",
  "activity",
  "task",
  "chore",
  "phone",
  "transportation",
  "clothing",
  "accessory",
  "headwear",
  "eyewear",
  "footwear",
  "body",
  "direction",
  "demonstrative",
  "indefinite",
  "question",
  "event",
  "money",
  "health",
  "weather",
  "path",
  "destination",
  "workplace",
  "message",
  "plant",
  "trash",
  "duration",
  "adjective",
  "verb",
  "degree",
  "frequency",
  "quantifier",
  "negative",
  "polite",
  "casual",
];

const objectTagOptions = [
  "buyable",
  "thing",
  "person",
  "place",
  "food",
  "drink",
  "travel",
  "furniture",
  "structure",
  "room",
  "nature",
  "outdoor",
  "church",
  "school",
  "office",
  "electronics",
  "kitchen",
  "book",
  "movie",
  "music",
  "study",
  "language",
  "activity",
  "task",
  "chore",
  "phone",
  "transportation",
  "clothing",
  "accessory",
  "headwear",
  "eyewear",
  "footwear",
  "body",
  "direction",
  "demonstrative",
  "indefinite",
  "question",
  "event",
  "money",
  "weather",
  "path",
  "destination",
  "workplace",
  "message",
  "plant",
  "trash",
  "duration",
];

const emptyActionForms: PatternLabActionForms = {
  present: "",
  past: "",
  politeStem: "",
  stem: "",
  lForm: "",
  pastModifier: "",
  presentModifier: "",
  ifForm: "",
  command: "",
};

const emptyAdjectiveForms: PatternLabAdjectiveForms = {
  present: "",
  past: "",
  exclaim: "",
  right: "",
  futureGuess: "",
  connective: "",
  since: "",
  but: "",
  ifForm: "",
  background: "",
  becauseYouSee: "",
  asYouKnow: "",
  evenIf: "",
  looks: "",
  became: "",
  apparently: "",
};

const initialForm: PatternLabFormValues = {
  kind: "noun",
  korean: "",
  english: "",
  englishPast: "",
  englishGerund: "",
  enabled: true,
  tags: [],
  objectTags: [],
  subjectTags: [],
  extraKind: "",
  nounType: "",
  comparableGroup: "",
  canPossess: true,
  actionFrame: "",
  safeActionIds: [],
  blockedActionIds: [],
  safeAdjectiveIds: [],
  blockedAdjectiveIds: [],
  safeObjectNounIds: [],
  blockedObjectNounIds: [],
  safeSubjectNounIds: [],
  blockedSubjectNounIds: [],
  tenseTags: [],
  identityNoun: false,
  naturalAsRequestItem: false,
  objectParticleForm: "",
  subjectParticleForm: "",
  topicParticleForm: "",
  safePatterns: [],
  blockedPatterns: [],
  actionForms: emptyActionForms,
  adjectiveForms: emptyAdjectiveForms,
};

function toggleArrayValue<T>(values: T[], value: T): T[] {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
}

function makeId(kind: PatternLabWordKind, korean: string) {
  const asciiHint = korean
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, 32);

  return `${kind}-${asciiHint || Date.now()}`;
}

function compactObject<T extends Record<string, string>>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [key, entry.trim()])
  ) as T;
}

function mergeStringRecord<T extends Record<string, string>>(
  template: T,
  value: unknown
): T {
  const record =
    typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : {};

  return Object.fromEntries(
    Object.keys(template).map((key) => [
      key,
      typeof record[key] === "string" ? record[key] : "",
    ])
  ) as T;
}

function formFromPatternLabWord(word: PatternLabWord): PatternLabFormValues {
  return {
    kind: word.kind,
    korean: word.korean,
    english: word.english,
    englishPast: word.englishPast ?? "",
    englishGerund: word.englishGerund ?? "",
    enabled: word.enabled,
    tags: word.tags ?? [],
    objectTags: word.objectTags ?? [],
    subjectTags: word.subjectTags ?? [],
    extraKind: word.extraKind ?? "",
    nounType: word.nounType ?? "",
    comparableGroup: word.comparableGroup ?? "",
    canPossess: word.canPossess ?? true,
    actionFrame: word.actionFrame ?? "",
    safeActionIds: word.safeActionIds ?? [],
    blockedActionIds: word.blockedActionIds ?? [],
    safeAdjectiveIds: word.safeAdjectiveIds ?? [],
    blockedAdjectiveIds: word.blockedAdjectiveIds ?? [],
    safeObjectNounIds: word.safeObjectNounIds ?? [],
    blockedObjectNounIds: word.blockedObjectNounIds ?? [],
    safeSubjectNounIds: word.safeSubjectNounIds ?? [],
    blockedSubjectNounIds: word.blockedSubjectNounIds ?? [],
    tenseTags: word.tenseTags ?? [],
    identityNoun: word.identityNoun ?? false,
    naturalAsRequestItem: word.naturalAsRequestItem ?? false,
    objectParticleForm: word.objectParticleForm ?? word.koreanWithParticle ?? "",
    subjectParticleForm: word.subjectParticleForm ?? "",
    topicParticleForm: word.topicParticleForm ?? "",
    safePatterns: word.safePatterns ?? [],
    blockedPatterns: word.blockedPatterns ?? [],
    actionForms: mergeStringRecord(emptyActionForms, word.forms),
    adjectiveForms: mergeStringRecord(emptyAdjectiveForms, word.forms),
  };
}

function buildPatternLabWord(
  values: PatternLabFormValues,
  existingWord?: PatternLabWord
): PatternLabWord {
  const kind = values.kind;
  const actionForms = compactObject(values.actionForms);
  const adjectiveForms = compactObject(values.adjectiveForms);
  const word: PatternLabWord = {
    id: existingWord?.id ?? makeId(kind, values.korean),
    kind,
    korean: values.korean.trim(),
    english: values.english.trim(),
    tags: values.tags,
    enabled: values.enabled,
    source: existingWord?.source ?? "manual",
    createdAt: existingWord?.createdAt ?? new Date(),
    lastModified: new Date(),
  };

  if (values.englishPast.trim()) word.englishPast = values.englishPast.trim();
  if (values.englishGerund.trim()) word.englishGerund = values.englishGerund.trim();
  if (values.objectTags.length > 0) word.objectTags = values.objectTags;
  if (values.subjectTags.length > 0) word.subjectTags = values.subjectTags;
  if (values.extraKind) word.extraKind = values.extraKind;
  if (values.nounType) word.nounType = values.nounType;
  if (values.comparableGroup.trim()) word.comparableGroup = values.comparableGroup.trim();
  if (!values.canPossess) word.canPossess = false;
  if (values.actionFrame) word.actionFrame = values.actionFrame;
  if (values.safeActionIds.length > 0) word.safeActionIds = values.safeActionIds;
  if (values.blockedActionIds.length > 0) word.blockedActionIds = values.blockedActionIds;
  if (values.safeAdjectiveIds.length > 0) word.safeAdjectiveIds = values.safeAdjectiveIds;
  if (values.blockedAdjectiveIds.length > 0) word.blockedAdjectiveIds = values.blockedAdjectiveIds;
  if (values.safeObjectNounIds.length > 0) word.safeObjectNounIds = values.safeObjectNounIds;
  if (values.blockedObjectNounIds.length > 0) word.blockedObjectNounIds = values.blockedObjectNounIds;
  if (values.safeSubjectNounIds.length > 0) word.safeSubjectNounIds = values.safeSubjectNounIds;
  if (values.blockedSubjectNounIds.length > 0) word.blockedSubjectNounIds = values.blockedSubjectNounIds;
  if (values.tenseTags.length > 0) word.tenseTags = values.tenseTags;
  if (values.identityNoun) word.identityNoun = true;
  if (values.naturalAsRequestItem) word.naturalAsRequestItem = true;
  if (values.objectParticleForm.trim()) word.objectParticleForm = values.objectParticleForm.trim();
  if (values.subjectParticleForm.trim()) word.subjectParticleForm = values.subjectParticleForm.trim();
  if (values.topicParticleForm.trim()) word.topicParticleForm = values.topicParticleForm.trim();
  if (values.safePatterns.length > 0) word.safePatterns = values.safePatterns;
  if (values.blockedPatterns.length > 0) word.blockedPatterns = values.blockedPatterns;
  if (kind === "action") word.forms = actionForms;
  if (kind === "adjective") word.forms = adjectiveForms;

  return word;
}

function MultiCheckboxField<T extends string | number>({
  label,
  values,
  options,
  onToggle,
  getLabel = String,
}: {
  label: string;
  values: T[];
  options: T[];
  onToggle: (value: T) => void;
  getLabel?: (value: T) => string;
}) {
  return (
    <div className={styles.field}>
      <span className={styles.label}>{label}</span>
      <div className={styles.optionGrid}>
        {options.map((option) => (
          <label key={String(option)} className={styles.checkboxLabel}>
            <input
              type="checkbox"
              checked={values.includes(option)}
              onChange={() => onToggle(option)}
            />
            <span>{getLabel(option)}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

function wordOptionLabel(word: PatternLabWord): string {
  return `${word.korean} (${word.english})`;
}

export default function PatternLabWordsPage() {
  const [words, setWords] = useState<PatternLabWord[]>([]);
  const [form, setForm] = useState<PatternLabFormValues>(initialForm);
  const [editingWord, setEditingWord] = useState<PatternLabWord | null>(null);
  const [status, setStatus] = useState("Loading Pattern Lab table...");

  useEffect(() => {
    async function loadWords() {
      const user = auth.currentUser;
      if (!user) {
        setStatus("No signed-in user found.");
        return;
      }

      const loadedWords = await fetchPatternLabWords(user.uid);
      setWords(loadedWords);
      setStatus(`Loaded ${loadedWords.length} Pattern Lab rows.`);
    }

    loadWords().catch((error) => {
      console.error("Failed to load Pattern Lab rows:", error);
      setStatus("Could not load Pattern Lab table.");
    });
  }, []);

  const groupedCounts = useMemo(() => {
    return words.reduce<Record<string, number>>((counts, word) => {
      counts[word.kind] = (counts[word.kind] ?? 0) + 1;
      return counts;
    }, {});
  }, [words]);

  const actionOptions = useMemo(
    () => words.filter((word) => word.kind === "action").map((word) => word.id),
    [words]
  );
  const adjectiveOptions = useMemo(
    () => words.filter((word) => word.kind === "adjective").map((word) => word.id),
    [words]
  );
  const nounOptions = useMemo(
    () => words.filter((word) => word.kind === "noun").map((word) => word.id),
    [words]
  );
  const wordLabelById = useMemo(
    () =>
      Object.fromEntries(words.map((word) => [word.id, wordOptionLabel(word)])),
    [words]
  );

  function setField<K extends keyof PatternLabFormValues>(
    key: K,
    value: PatternLabFormValues[K]
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function toggleStringField(
    key:
      | "tags"
      | "objectTags"
      | "subjectTags"
      | "safeActionIds"
      | "blockedActionIds"
      | "safeAdjectiveIds"
      | "blockedAdjectiveIds"
      | "safeObjectNounIds"
      | "blockedObjectNounIds"
      | "safeSubjectNounIds"
      | "blockedSubjectNounIds",
    value: string
  ) {
    setForm((current) => ({
      ...current,
      [key]: toggleArrayValue(current[key], value),
    }));
  }

  function togglePatternField(key: "safePatterns" | "blockedPatterns", value: number) {
    setForm((current) => ({
      ...current,
      [key]: toggleArrayValue(current[key], value),
    }));
  }

  function updateActionForm(key: keyof PatternLabActionForms, value: string) {
    setForm((current) => ({
      ...current,
      actionForms: { ...current.actionForms, [key]: value },
    }));
  }

  function updateAdjectiveForm(key: keyof PatternLabAdjectiveForms, value: string) {
    setForm((current) => ({
      ...current,
      adjectiveForms: { ...current.adjectiveForms, [key]: value },
    }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const user = auth.currentUser;
    if (!user) return;

    const word = buildPatternLabWord(form, editingWord ?? undefined);
    await savePatternLabWord(user.uid, word);
    setWords((current) => [
      word,
      ...current.filter((item) => item.id !== word.id),
    ]);
    setForm(initialForm);
    setEditingWord(null);
    setStatus(
      editingWord
        ? `Saved changes to ${word.korean}.`
        : `Saved ${word.korean} to Pattern Lab table.`
    );
  }

  function handleEdit(word: PatternLabWord) {
    setEditingWord(word);
    setForm(formFromPatternLabWord(word));
    setStatus(`Editing ${word.korean}.`);
  }

  function handleClearForm() {
    setEditingWord(null);
    setForm(initialForm);
  }

  async function handleToggleEnabled(word: PatternLabWord) {
    const user = auth.currentUser;
    if (!user) return;

    const updatedWord = {
      ...word,
      enabled: !word.enabled,
      lastModified: new Date(),
    };

    await updatePatternLabWord(user.uid, updatedWord);
    setWords((current) =>
      current.map((item) => (item.id === word.id ? updatedWord : item))
    );
  }

  async function handleDelete(word: PatternLabWord) {
    const user = auth.currentUser;
    if (!user) return;

    await deletePatternLabWord(user.uid, word.id);
    setWords((current) => current.filter((item) => item.id !== word.id));
  }

  return (
    <main className={`page ${styles.page}`}>
      <section className={styles.headerBand}>
        <div>
          <p className={styles.eyebrow}>Separate Table</p>
          <h1 className={styles.title}>Pattern Lab Words</h1>
        </div>
        <p className={styles.status}>{status}</p>
      </section>

      <section className={styles.layout}>
        <form className={styles.formPanel} onSubmit={handleSubmit}>
          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>Core</legend>

            <div className={styles.twoColumn}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="pattern-kind">
                  Kind
                </label>
                <select
                  id="pattern-kind"
                  className={styles.input}
                  value={form.kind}
                  onChange={(event) =>
                    setField("kind", event.target.value as PatternLabWordKind)
                  }
                >
                  {kindOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>

              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={form.enabled}
                  onChange={() => setField("enabled", !form.enabled)}
                />
                <span>Enabled</span>
              </label>
            </div>

            <div className={styles.twoColumn}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="pattern-korean">
                  Korean
                </label>
                <input
                  id="pattern-korean"
                  className={styles.input}
                  value={form.korean}
                  onChange={(event) => setField("korean", event.target.value)}
                  required
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="pattern-english">
                  English
                </label>
                <input
                  id="pattern-english"
                  className={styles.input}
                  value={form.english}
                  onChange={(event) => setField("english", event.target.value)}
                  required
                />
              </div>
            </div>

            <div className={styles.twoColumn}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="pattern-english-past">
                  English Past
                </label>
                <input
                  id="pattern-english-past"
                  className={styles.input}
                  value={form.englishPast}
                  onChange={(event) => setField("englishPast", event.target.value)}
                  placeholder="drank, bought, studied"
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="pattern-english-gerund">
                  English Gerund
                </label>
                <input
                  id="pattern-english-gerund"
                  className={styles.input}
                  value={form.englishGerund}
                  onChange={(event) => setField("englishGerund", event.target.value)}
                  placeholder="drinking, buying, studying"
                />
              </div>
            </div>
          </fieldset>

          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>Compatibility</legend>

            <MultiCheckboxField
              label="Tags"
              values={form.tags}
              options={tagOptions}
              onToggle={(value) => toggleStringField("tags", value)}
            />

            <MultiCheckboxField
              label="Object Tags"
              values={form.objectTags}
              options={objectTagOptions}
              onToggle={(value) => toggleStringField("objectTags", value)}
            />

            <MultiCheckboxField
              label="Subject Tags"
              values={form.subjectTags}
              options={objectTagOptions}
              onToggle={(value) => toggleStringField("subjectTags", value)}
            />
          </fieldset>

          {form.kind === "noun" && (
            <fieldset className={styles.fieldset}>
              <legend className={styles.legend}>Noun Pairing Rules</legend>

              <div className={styles.formGrid}>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="pattern-noun-type">
                    Noun Type
                  </label>
                  <select
                    id="pattern-noun-type"
                    className={styles.input}
                    value={form.nounType}
                    onChange={(event) =>
                      setField("nounType", event.target.value as PatternLabNounType | "")
                    }
                  >
                    <option value="">none</option>
                    {nounTypeOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.field}>
                  <label className={styles.label} htmlFor="pattern-comparable-group">
                    Comparable Group
                  </label>
                  <input
                    id="pattern-comparable-group"
                    className={styles.input}
                    value={form.comparableGroup}
                    onChange={(event) =>
                      setField("comparableGroup", event.target.value)
                    }
                    list="pattern-comparable-groups"
                    placeholder="food, person, place"
                  />
                  <datalist id="pattern-comparable-groups">
                    {comparableGroupOptions.map((option) => (
                      <option key={option} value={option} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className={styles.checkboxRow}>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={form.canPossess}
                    onChange={() => setField("canPossess", !form.canPossess)}
                  />
                  <span>Can appear with 있어요/없어요</span>
                </label>
              </div>

              <MultiCheckboxField
                label="Safe Actions"
                values={form.safeActionIds}
                options={actionOptions}
                onToggle={(value) => toggleStringField("safeActionIds", value)}
                getLabel={(value) => wordLabelById[value] ?? value}
              />

              <MultiCheckboxField
                label="Blocked Actions"
                values={form.blockedActionIds}
                options={actionOptions}
                onToggle={(value) => toggleStringField("blockedActionIds", value)}
                getLabel={(value) => wordLabelById[value] ?? value}
              />

              <MultiCheckboxField
                label="Safe Adjectives"
                values={form.safeAdjectiveIds}
                options={adjectiveOptions}
                onToggle={(value) => toggleStringField("safeAdjectiveIds", value)}
                getLabel={(value) => wordLabelById[value] ?? value}
              />

              <MultiCheckboxField
                label="Blocked Adjectives"
                values={form.blockedAdjectiveIds}
                options={adjectiveOptions}
                onToggle={(value) => toggleStringField("blockedAdjectiveIds", value)}
                getLabel={(value) => wordLabelById[value] ?? value}
              />
            </fieldset>
          )}

          {form.kind === "action" && (
            <fieldset className={styles.fieldset}>
              <legend className={styles.legend}>Action Pairing Rules</legend>

              <div className={styles.twoColumn}>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="pattern-action-frame">
                    Action Frame
                  </label>
                  <select
                    id="pattern-action-frame"
                    className={styles.input}
                    value={form.actionFrame}
                    onChange={(event) =>
                      setField("actionFrame", event.target.value as PatternLabActionFrame | "")
                    }
                  >
                    <option value="">none</option>
                    {actionFrameOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <MultiCheckboxField
                label="Safe Object Nouns"
                values={form.safeObjectNounIds}
                options={nounOptions}
                onToggle={(value) => toggleStringField("safeObjectNounIds", value)}
                getLabel={(value) => wordLabelById[value] ?? value}
              />

              <MultiCheckboxField
                label="Blocked Object Nouns"
                values={form.blockedObjectNounIds}
                options={nounOptions}
                onToggle={(value) => toggleStringField("blockedObjectNounIds", value)}
                getLabel={(value) => wordLabelById[value] ?? value}
              />
            </fieldset>
          )}

          {form.kind === "adjective" && (
            <fieldset className={styles.fieldset}>
              <legend className={styles.legend}>Adjective Pairing Rules</legend>

              <MultiCheckboxField
                label="Safe Subject Nouns"
                values={form.safeSubjectNounIds}
                options={nounOptions}
                onToggle={(value) => toggleStringField("safeSubjectNounIds", value)}
                getLabel={(value) => wordLabelById[value] ?? value}
              />

              <MultiCheckboxField
                label="Blocked Subject Nouns"
                values={form.blockedSubjectNounIds}
                options={nounOptions}
                onToggle={(value) => toggleStringField("blockedSubjectNounIds", value)}
                getLabel={(value) => wordLabelById[value] ?? value}
              />
            </fieldset>
          )}

          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>Pattern Lab Options</legend>

            <div className={styles.twoColumn}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="pattern-extra-kind">
                  Extra Kind
                </label>
                <select
                  id="pattern-extra-kind"
                  className={styles.input}
                  value={form.extraKind}
                  onChange={(event) =>
                    setField("extraKind", event.target.value as PatternLabExtraKind | "")
                  }
                >
                  <option value="">none</option>
                  {extraKindOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="pattern-object-form">
                  Object Form
                </label>
                <input
                  id="pattern-object-form"
                  className={styles.input}
                  value={form.objectParticleForm}
                  onChange={(event) =>
                    setField("objectParticleForm", event.target.value)
                  }
                  placeholder="책을 / 커피를"
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="pattern-subject-form">
                  Subject Form
                </label>
                <input
                  id="pattern-subject-form"
                  className={styles.input}
                  value={form.subjectParticleForm}
                  onChange={(event) =>
                    setField("subjectParticleForm", event.target.value)
                  }
                  placeholder="책이 / 커피가"
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="pattern-topic-form">
                  Topic Form
                </label>
                <input
                  id="pattern-topic-form"
                  className={styles.input}
                  value={form.topicParticleForm}
                  onChange={(event) =>
                    setField("topicParticleForm", event.target.value)
                  }
                  placeholder="책은 / 커피는"
                />
              </div>
            </div>

            <div className={styles.checkboxRow}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={form.identityNoun}
                  onChange={() => setField("identityNoun", !form.identityNoun)}
                />
                <span>Identity noun</span>
              </label>

              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={form.naturalAsRequestItem}
                  onChange={() =>
                    setField("naturalAsRequestItem", !form.naturalAsRequestItem)
                  }
                />
                <span>Natural request item</span>
              </label>
            </div>

            <MultiCheckboxField
              label="Tense Tags"
              values={form.tenseTags}
              options={["present", "past", "future"]}
              onToggle={(value) =>
                setField("tenseTags", toggleArrayValue(form.tenseTags, value))
              }
            />
          </fieldset>

          {form.kind === "action" && (
            <fieldset className={styles.fieldset}>
              <legend className={styles.legend}>Action Forms</legend>
              <div className={styles.formGrid}>
                {Object.entries(form.actionForms).map(([key, value]) => (
                  <div key={key} className={styles.field}>
                    <label className={styles.label} htmlFor={`action-${key}`}>
                      {key}
                    </label>
                    <input
                      id={`action-${key}`}
                      className={styles.input}
                      value={value}
                      onChange={(event) =>
                        updateActionForm(
                          key as keyof PatternLabActionForms,
                          event.target.value
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            </fieldset>
          )}

          {form.kind === "adjective" && (
            <fieldset className={styles.fieldset}>
              <legend className={styles.legend}>Adjective Forms</legend>
              <div className={styles.formGrid}>
                {Object.entries(form.adjectiveForms).map(([key, value]) => (
                  <div key={key} className={styles.field}>
                    <label className={styles.label} htmlFor={`adjective-${key}`}>
                      {key}
                    </label>
                    <input
                      id={`adjective-${key}`}
                      className={styles.input}
                      value={value}
                      onChange={(event) =>
                        updateAdjectiveForm(
                          key as keyof PatternLabAdjectiveForms,
                          event.target.value
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            </fieldset>
          )}

          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>Pattern Overrides</legend>
            <MultiCheckboxField
              label="Safe Patterns"
              values={form.safePatterns}
              options={conversationPatterns.map((pattern) => pattern.id)}
              onToggle={(value) => togglePatternField("safePatterns", value)}
              getLabel={(value) => {
                const pattern = conversationPatterns.find((item) => item.id === value);
                return pattern?.koreanPattern ?? String(value);
              }}
            />

            <MultiCheckboxField
              label="Blocked Patterns"
              values={form.blockedPatterns}
              options={conversationPatterns.map((pattern) => pattern.id)}
              onToggle={(value) => togglePatternField("blockedPatterns", value)}
              getLabel={(value) => {
                const pattern = conversationPatterns.find((item) => item.id === value);
                return pattern?.koreanPattern ?? String(value);
              }}
            />
          </fieldset>

          <div className={styles.actions}>
            <button type="submit" className={styles.primaryButton}>
              {editingWord ? "Save Changes" : "Add Pattern Lab Row"}
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={handleClearForm}
            >
              {editingWord ? "Cancel Edit" : "Clear"}
            </button>
          </div>
        </form>

        <aside className={styles.listPanel}>
          <div className={styles.summaryGrid}>
            {kindOptions.map((kind) => (
              <div key={kind} className={styles.summaryItem}>
                <strong>{groupedCounts[kind] ?? 0}</strong>
                <span>{kind}</span>
              </div>
            ))}
          </div>

          <div className={styles.wordList}>
            {words.map((word) => (
              <article key={word.id} className={styles.wordItem}>
                <div>
                  <strong>{word.korean}</strong>
                  <span>{word.english}</span>
                  <small>
                    {word.kind} {word.tags.length > 0 ? `- ${word.tags.join(", ")}` : ""}
                  </small>
                </div>
                <div className={styles.itemActions}>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => handleEdit(word)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => handleToggleEnabled(word)}
                  >
                    {word.enabled ? "Disable" : "Enable"}
                  </button>
                  <button
                    type="button"
                    className={styles.dangerButton}
                    onClick={() => handleDelete(word)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        </aside>
      </section>
    </main>
  );
}
