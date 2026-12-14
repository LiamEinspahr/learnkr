import { useMemo, useState } from "react";
import Modal from "../../components/modal/Modal";
import { characterAssetsBySymbol } from "./data/characterAssets";
import styles from "./CharactersPage.module.css";
import { usePageTitle } from "../../settings/uiLabels";

type CharacterGroup = "자음" | "쌍자음" | "모음";

type AudioExample = {
  label: string;
  src?: string;
};

type CharacterInfo = {
  symbol: string;
  romanization: string;
  group: CharacterGroup;
  writingDiagramSrc?: string;
  tonguePositionDiagramSrc?: string;
  audioExamples?: AudioExample[];
  batchimRules: string[];
  choseongRules: string[];
  pronunciationNotes: string[];
};

type CharacterColumn = {
  title: CharacterGroup;
  items: CharacterInfo[];
};

const commonConsonantRules = {
  batchimRules: [
    "Can appear in the final consonant position.",
    "Final consonants are released less strongly than initial consonants.",
  ],
  choseongRules: [
    "Can start a syllable block before a vowel.",
    "Initial sound can shift slightly by word position and surrounding sounds.",
  ],
  pronunciationNotes: ["Practice the initial and final versions separately."],
};

const commonVowelRules = {
  batchimRules: ["Vowels do not appear as 받침 by themselves."],
  choseongRules: ["Combines with an initial consonant to form a syllable block."],
  pronunciationNotes: [
    "Keep the vowel shape and mouth position steady through the sound.",
  ],
};

const characterColumns: CharacterColumn[] = [
  {
    title: "자음",
    items: [
      {
        symbol: "ㄱ",
        romanization: "g/k",
        group: "자음",
        ...commonConsonantRules,
      },
      {
        symbol: "ㄴ",
        romanization: "n",
        group: "자음",
        ...commonConsonantRules,
      },
      {
        symbol: "ㄷ",
        romanization: "d/t",
        group: "자음",
        ...commonConsonantRules,
      },
      {
        symbol: "ㄹ",
        romanization: "r/l",
        group: "자음",
        ...commonConsonantRules,
      },
      {
        symbol: "ㅁ",
        romanization: "m",
        group: "자음",
        ...commonConsonantRules,
      },
      {
        symbol: "ㅂ",
        romanization: "b/p",
        group: "자음",
        ...commonConsonantRules,
      },
      {
        symbol: "ㅅ",
        romanization: "s",
        group: "자음",
        ...commonConsonantRules,
      },
      {
        symbol: "ㅇ",
        romanization: "ng",
        group: "자음",
        batchimRules: [
          "Silent in initial position, but pronounced ng in 받침 position.",
          "Links smoothly into a following vowel when syllables connect.",
        ],
        choseongRules: [
          "Silent placeholder when a syllable starts with a vowel sound.",
        ],
        pronunciationNotes: [
          "The written character stays the same, but the sound depends heavily on position.",
        ],
      },
      {
        symbol: "ㅈ",
        romanization: "j",
        group: "자음",
        ...commonConsonantRules,
      },
      {
        symbol: "ㅊ",
        romanization: "ch",
        group: "자음",
        ...commonConsonantRules,
        pronunciationNotes: ["Aspirated, with a clear puff of air."],
      },
      {
        symbol: "ㅋ",
        romanization: "k",
        group: "자음",
        ...commonConsonantRules,
        pronunciationNotes: ["Aspirated, with a clear puff of air."],
      },
      {
        symbol: "ㅌ",
        romanization: "t",
        group: "자음",
        ...commonConsonantRules,
        pronunciationNotes: ["Aspirated, with a clear puff of air."],
      },
      {
        symbol: "ㅍ",
        romanization: "p",
        group: "자음",
        ...commonConsonantRules,
        pronunciationNotes: ["Aspirated, with a clear puff of air."],
      },
      {
        symbol: "ㅎ",
        romanization: "h",
        group: "자음",
        ...commonConsonantRules,
        pronunciationNotes: [
          "Can combine with nearby consonants and make them sound aspirated.",
        ],
      },
    ],
  },
  {
    title: "쌍자음",
    items: [
      {
        symbol: "ㄲ",
        romanization: "kk",
        group: "쌍자음",
        batchimRules: ["Can appear as a tense final consonant."],
        choseongRules: ["Starts a syllable with a tense ㄱ sound."],
        pronunciationNotes: [
          "Produced with extra tension and no strong puff of air.",
        ],
      },
      {
        symbol: "ㄸ",
        romanization: "tt",
        group: "쌍자음",
        batchimRules: ["Does not commonly appear as a standalone 받침."],
        choseongRules: ["Starts a syllable with a tense ㄷ sound."],
        pronunciationNotes: [
          "Produced with extra tension and no strong puff of air.",
        ],
      },
      {
        symbol: "ㅃ",
        romanization: "pp",
        group: "쌍자음",
        batchimRules: ["Does not commonly appear as a standalone 받침."],
        choseongRules: ["Starts a syllable with a tense ㅂ sound."],
        pronunciationNotes: [
          "Produced with extra tension and no strong puff of air.",
        ],
      },
      {
        symbol: "ㅆ",
        romanization: "ss",
        group: "쌍자음",
        batchimRules: ["Often pronounced as a final t sound in 받침 position."],
        choseongRules: ["Starts a syllable with a tense ㅅ sound."],
        pronunciationNotes: [
          "Keep the tongue and airflow tighter than plain ㅅ.",
        ],
      },
      {
        symbol: "ㅉ",
        romanization: "jj",
        group: "쌍자음",
        batchimRules: ["Does not commonly appear as a standalone 받침."],
        choseongRules: ["Starts a syllable with a tense ㅈ sound."],
        pronunciationNotes: [
          "Produced with extra tension and no strong puff of air.",
        ],
      },
    ],
  },
  {
    title: "모음",
    items: [
      { symbol: "ㅏ", romanization: "a", group: "모음", ...commonVowelRules },
      { symbol: "ㅑ", romanization: "ya", group: "모음", ...commonVowelRules },
      { symbol: "ㅓ", romanization: "eo", group: "모음", ...commonVowelRules },
      { symbol: "ㅕ", romanization: "yeo", group: "모음", ...commonVowelRules },
      { symbol: "ㅗ", romanization: "o", group: "모음", ...commonVowelRules },
      { symbol: "ㅛ", romanization: "yo", group: "모음", ...commonVowelRules },
      { symbol: "ㅜ", romanization: "u", group: "모음", ...commonVowelRules },
      { symbol: "ㅠ", romanization: "yu", group: "모음", ...commonVowelRules },
      { symbol: "ㅡ", romanization: "eu", group: "모음", ...commonVowelRules },
      { symbol: "ㅣ", romanization: "i", group: "모음", ...commonVowelRules },
      { symbol: "ㅐ", romanization: "ae", group: "모음", ...commonVowelRules },
      { symbol: "ㅒ", romanization: "yae", group: "모음", ...commonVowelRules },
      { symbol: "ㅔ", romanization: "e", group: "모음", ...commonVowelRules },
      { symbol: "ㅖ", romanization: "ye", group: "모음", ...commonVowelRules },
      { symbol: "ㅘ", romanization: "wa", group: "모음", ...commonVowelRules },
      { symbol: "ㅙ", romanization: "wae", group: "모음", ...commonVowelRules },
      { symbol: "ㅚ", romanization: "oe", group: "모음", ...commonVowelRules },
      { symbol: "ㅝ", romanization: "wo", group: "모음", ...commonVowelRules },
      { symbol: "ㅞ", romanization: "we", group: "모음", ...commonVowelRules },
      { symbol: "ㅟ", romanization: "wi", group: "모음", ...commonVowelRules },
      { symbol: "ㅢ", romanization: "ui", group: "모음", ...commonVowelRules },
    ],
  },
];

function renderList(items: string[]) {
  if (items.length === 0) {
    return <p className={styles.emptyText}>None</p>;
  }

  return (
    <ul className={styles.ruleList}>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

function AssetPanel({
  title,
  src,
  symbol,
}: {
  title: string;
  src?: string;
  symbol: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const shouldShowImage = src && failedSrc !== src;

  return (
    <section className={styles.assetPanel}>
      <h3 className={styles.sectionTitle}>{title}</h3>
      <div className={styles.assetFrame}>
        {shouldShowImage ? (
          <img
            src={src}
            alt={`${symbol} ${title}`}
            className={styles.asset}
            onError={() => setFailedSrc(src)}
          />
        ) : (
          <span className={styles.assetPlaceholder}>{symbol}</span>
        )}
      </div>
    </section>
  );
}

function CharacterDetailModal({
  character,
  isOpen,
  onClose,
}: {
  character: CharacterInfo | null;
  isOpen: boolean;
  onClose: () => void;
}) {
  const audioExamples = useMemo(() => {
    const examples = character?.audioExamples ?? [];

    return Array.from({ length: 3 }, (_, index) => {
      return examples[index] ?? { label: `Example ${index + 1}` };
    });
  }, [character]);

  if (!character) {
    return null;
  }

  const footer = (
    <button type="button" className={styles.closeButton} onClick={onClose}>
      Close
    </button>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Character Details"
      footer={footer}
      className={styles.detailModal}
    >
      <div className={styles.modalContent}>
        <section className={styles.characterHero}>
          <div>
            <p className={styles.groupLabel}>{character.group}</p>
            <p className={styles.modalSymbol}>{character.symbol}</p>
          </div>

          <div className={styles.pronunciationCard}>
            <span className={styles.sectionTitle}>Romanization</span>
            <strong>{character.romanization}</strong>
          </div>
        </section>

        <div className={styles.mediaGrid}>
          <AssetPanel
            title="Writing / Stroke Order"
            src={character.writingDiagramSrc}
            symbol={character.symbol}
          />
          <AssetPanel
            title="Tongue Position"
            src={character.tonguePositionDiagramSrc}
            symbol={character.symbol}
          />
        </div>

        <section className={styles.audioPanel}>
          <h3 className={styles.sectionTitle}>Example Audio</h3>
          <div className={styles.audioGrid}>
            {audioExamples.map((audio) =>
              audio.src ? (
                <audio
                  key={audio.label}
                  className={styles.audioControl}
                  aria-label={`${character.symbol} ${audio.label}`}
                  controls
                  src={audio.src}
                >
                  {audio.label}
                </audio>
              ) : (
                <button
                  key={audio.label}
                  type="button"
                  className={styles.audioPlaceholder}
                  disabled
                >
                  {audio.label}
                </button>
              )
            )}
          </div>
        </section>

        <div className={styles.rulesGrid}>
          <section className={styles.infoPanel}>
            <h3 className={styles.sectionTitle}>받침 Rules</h3>
            {renderList(character.batchimRules)}
          </section>

          <section className={styles.infoPanel}>
            <h3 className={styles.sectionTitle}>초성 Rules</h3>
            {renderList(character.choseongRules)}
          </section>

          <section className={`${styles.infoPanel} ${styles.fullWidth}`}>
            <h3 className={styles.sectionTitle}>Extra Pronunciation Notes</h3>
            {renderList(character.pronunciationNotes)}
          </section>
        </div>
      </div>
    </Modal>
  );
}

export default function CharactersPage() {
  const pageTitle = usePageTitle("characters");
  const [selectedCharacter, setSelectedCharacter] =
    useState<CharacterInfo | null>(null);
  const selectedCharacterWithAssets = selectedCharacter
    ? {
        ...selectedCharacter,
        ...(characterAssetsBySymbol[selectedCharacter.symbol] ?? {}),
      }
    : null;

  return (
    <main className={`page ${styles.page}`}>
      <div className={`card ${styles.headerCard}`}>
        <h1 className={styles.title}>{pageTitle}</h1>
        <p className={styles.description}>
          Hangul consonants, double consonants, and vowels.
        </p>
      </div>

      <section className={styles.columns} aria-label="Korean characters">
        {characterColumns.map((column) => (
          <div className={styles.column} key={column.title}>
            <h2 className={styles.columnTitle}>{column.title}</h2>

            <div className={styles.boxList}>
              {column.items.map((item) => (
                <button
                  className={styles.characterBox}
                  key={item.symbol}
                  type="button"
                  onClick={() => setSelectedCharacter(item)}
                  aria-label={`${item.symbol}, ${item.romanization}`}
                >
                  <span className={styles.symbol}>{item.symbol}</span>
                  <span className={styles.romanization}>
                    {item.romanization}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>

      <CharacterDetailModal
        character={selectedCharacterWithAssets}
        isOpen={selectedCharacter !== null}
        onClose={() => setSelectedCharacter(null)}
      />
    </main>
  );
}
