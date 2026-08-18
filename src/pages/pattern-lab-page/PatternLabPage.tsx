import { useEffect, useMemo, useState } from "react";
import styles from "./PatternLabPage.module.css";
import { auth } from "../../lib/firebase";
import { fetchPatternLabWords } from "../../services/patternLabService";
import type { PatternLabWord } from "../../types/PatternLabWord";
import {
  conversationPatterns,
  generatePatternCard,
  type ExtraKind,
  type GeneratedPatternCard,
  type GeneratorSettings,
  type PuzzlePiece,
} from "./data/patternGenerator";

const initialSettings: GeneratorSettings = {
  time: true,
  frequency: true,
  degree: true,
  quantifier: true,
  pronoun: true,
  direction: true,
};

const settingLabels: { id: ExtraKind; label: string }[] = [
  { id: "time", label: "Time" },
  { id: "frequency", label: "Frequency" },
  { id: "degree", label: "Degree" },
  { id: "quantifier", label: "Quantifier" },
  { id: "pronoun", label: "Pronouns" },
  { id: "direction", label: "Direction" },
];

function getResultText(card: GeneratedPatternCard, selectedPieces: PuzzlePiece[]): string {
  if (selectedPieces.length === 0) return "Choose pieces from the bank.";

  const expectedIds = card.answerPieces.map((piece) => piece.id).join("|");
  const selectedIds = selectedPieces.map((piece) => piece.id).join("|");

  if (selectedIds === expectedIds) return "Correct.";
  if (selectedPieces.length < card.answerPieces.length) return "Keep building.";
  return "Not quite yet.";
}

export default function PatternLabPage() {
  const [settings, setSettings] = useState<GeneratorSettings>(initialSettings);
  const [sequence, setSequence] = useState(1);
  const [card, setCard] = useState(() => generatePatternCard(initialSettings, 1));
  const [selectedPieces, setSelectedPieces] = useState<PuzzlePiece[]>([]);
  const [showAnswer, setShowAnswer] = useState(false);
  const [patternLabWords, setPatternLabWords] = useState<PatternLabWord[]>([]);
  const [patternLabStatus, setPatternLabStatus] = useState("Loading Pattern Lab table...");

  useEffect(() => {
    async function loadPatternLabWords() {
      const user = auth.currentUser;
      if (!user) {
        setPatternLabStatus("No signed-in user found, so Pattern Lab is using starter rows.");
        return;
      }

      const words = await fetchPatternLabWords(user.uid);
      setPatternLabWords(words);
      setPatternLabStatus(`Loaded ${words.length} Pattern Lab rows.`);
      setSequence(2);
      setCard(generatePatternCard(initialSettings, 2, words));
      setSelectedPieces([]);
      setShowAnswer(false);
    }

    loadPatternLabWords().catch((error) => {
      console.error("Failed to load Pattern Lab rows:", error);
      setPatternLabStatus("Could not load Pattern Lab table, so Pattern Lab is using starter rows.");
    });
  }, []);

  const selectedIds = useMemo(
    () => new Set(selectedPieces.map((piece) => piece.id)),
    [selectedPieces]
  );
  const resultText = getResultText(card, selectedPieces);
  const isCorrect = resultText === "Correct.";

  function createNewCard(nextSettings = settings) {
    const nextSequence = sequence + 1;
    setSequence(nextSequence);
    setCard(generatePatternCard(nextSettings, nextSequence, patternLabWords));
    setSelectedPieces([]);
    setShowAnswer(false);
  }

  function toggleSetting(id: ExtraKind) {
    const nextSettings = { ...settings, [id]: !settings[id] };
    setSettings(nextSettings);
    createNewCard(nextSettings);
  }

  function addPiece(piece: PuzzlePiece) {
    if (selectedIds.has(piece.id) || showAnswer) return;
    setSelectedPieces((current) => [...current, piece]);
  }

  function removePiece(piece: PuzzlePiece) {
    if (showAnswer) return;
    setSelectedPieces((current) => current.filter((item) => item.id !== piece.id));
  }

  function revealAnswer() {
    setSelectedPieces(card.answerPieces);
    setShowAnswer(true);
  }

  return (
    <main className={`page ${styles.page}`}>
      <section className={styles.headerBand}>
        <div>
          <p className={styles.eyebrow}>Mega List Practice</p>
          <h1 className={styles.title}>Pattern Lab</h1>
        </div>

        <div className={styles.controls} aria-label="Generator settings">
          {settingLabels.map((setting) => (
            <label key={setting.id} className={styles.toggle}>
              <input
                type="checkbox"
                checked={settings[setting.id]}
                onChange={() => toggleSetting(setting.id)}
              />
              <span>{setting.label}</span>
            </label>
          ))}
        </div>
      </section>

      <section className={styles.practiceLayout}>
        <article className={styles.practiceCard}>
          <div className={styles.patternMeta}>
            <span>#{card.pattern.id}</span>
            <strong>{card.pattern.koreanPattern}</strong>
            <span>{card.pattern.coreMeaning}</span>
          </div>

          <div className={styles.promptBlock}>
            <p className={styles.promptLabel}>Build this sentence</p>
            <p className={styles.englishTarget}>{card.englishTarget}</p>
          </div>

          <div className={styles.answerArea} aria-label="Your answer">
            {selectedPieces.length === 0 ? (
              <span className={styles.placeholder}>Click pieces in order</span>
            ) : (
              selectedPieces.map((piece) => (
                <button
                  key={piece.id}
                  type="button"
                  className={styles.answerPiece}
                  onClick={() => removePiece(piece)}
                  title={`${piece.role}: ${piece.gloss}`}
                >
                  {piece.text}
                </button>
              ))
            )}
          </div>

          <div className={styles.bank} aria-label="Piece bank">
            {card.bankPieces.map((piece) => (
              <button
                key={piece.id}
                type="button"
                className={styles.bankPiece}
                onClick={() => addPiece(piece)}
                disabled={selectedIds.has(piece.id) || showAnswer}
                title={`${piece.role}: ${piece.gloss}`}
              >
                {piece.text}
              </button>
            ))}
          </div>

          <div className={styles.actions}>
            <button type="button" className={styles.primaryButton} onClick={() => createNewCard()}>
              New Card
            </button>
            <button type="button" className={styles.secondaryButton} onClick={() => setSelectedPieces([])}>
              Clear
            </button>
            <button type="button" className={styles.secondaryButton} onClick={revealAnswer}>
              Reveal
            </button>
          </div>

          <p className={`${styles.result} ${isCorrect ? styles.correct : ""}`}>{resultText}</p>
        </article>

        <aside className={styles.sidePanel}>
          <div className={styles.detailBlock}>
            <h2>Breakdown</h2>
            <ul className={styles.breakdownList}>
              {card.answerPieces.map((piece) => (
                <li key={piece.id}>
                  <strong>{piece.text}</strong>
                  <span>{piece.gloss}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className={styles.detailBlock}>
            <h2>Pattern Note</h2>
            <p>{card.explanation}</p>
            {card.extrasUsed.length > 0 && (
              <p className={styles.extras}>Extras: {card.extrasUsed.join(", ")}</p>
            )}
          </div>

          <div className={styles.detailBlock}>
            <h2>Pattern Lab Source</h2>
            <p>{patternLabStatus}</p>
            <p className={styles.extras}>{card.sourceLabel}</p>
          </div>
        </aside>
      </section>

      <section className={styles.catalogSection}>
        <h2>Pattern Catalog</h2>
        <div className={styles.catalogGrid}>
          {conversationPatterns.map((pattern) => (
            <div key={pattern.id} className={styles.catalogItem}>
              <span>#{pattern.id}</span>
              <strong>{pattern.koreanPattern}</strong>
              <small>{pattern.coreMeaning}</small>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
