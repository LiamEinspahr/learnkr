import type { ReactNode } from "react";
import type { FlashcardCard } from "../../../../flashcards/structure/FlashcardCard";
import type { FlashcardDeck, FlashcardDeckConfig } from "../../../../flashcards/structure/FlashcardDeck";
import { buildDeckTree } from "../../../../flashcards/cycle/queue/DeckTree";
import type { DeckTreeNode } from "../../../../flashcards/cycle/queue/DeckTree";
import { buildStudyQueue } from "../../../../flashcards/cycle/queue/StudyQueue";
import styles from "./DeckList.module.css";

type DeckListProps = {
    cards: FlashcardCard[];
    deckConfigs: FlashcardDeckConfig[];
    decks: FlashcardDeck[];
    /* False for engine cards the sentence engine cannot currently serve. */
    isCardAvailable: (card: FlashcardCard) => boolean;
    /* Opens the deck's settings: rename, description, options, delete. */
    onOptions: (deckId: string) => void;
    onStudy: (deckId: string) => void;
};

/* Every deck with what is waiting in it today. Counts come from the same queue builder the review
session uses, so the number shown is the number of cards a session will actually serve — limits
included. */
export default function DeckList({ cards, deckConfigs, decks, isCardAvailable, onOptions, onStudy }: DeckListProps) {
    const now = new Date();
    const tree = buildDeckTree(decks);
    const totalCardsByDeck = new Map<string, number>();

    for (const card of cards) {
        totalCardsByDeck.set(card.deckId, (totalCardsByDeck.get(card.deckId) ?? 0) + 1);
    }

    /* The empty Default deck is hidden, as in Anki, unless it is the only deck there is. */
    const visibleRoots = tree.filter(
        (node) => node.deck.id !== "default" || (totalCardsByDeck.get("default") ?? 0) > 0 || node.children.length > 0 || tree.length === 1
    );

    function renderRow(node: DeckTreeNode): ReactNode[] {
        const queue = buildStudyQueue({ cards, deckConfigs, decks, isCardAvailable, now, rootDeckId: node.deck.id });
        const { counts } = queue;
        const total = counts.new + counts.learning + counts.review;
        const count = (value: number, className: string) => (
            <td className={`${styles.count} ${value === 0 ? styles.zero : className}`}>{value}</td>
        );

        return [
            <tr key={node.deck.id} className={styles.row}>
                <td>
                    <button
                        type="button"
                        className={styles.deckName}
                        style={{ paddingLeft: `${node.depth * 20}px` }}
                        onClick={() => onStudy(node.deck.id)}
                        title={total > 0 ? "Study this deck" : "Nothing due right now"}
                    >
                        {node.label}
                    </button>
                    {queue.unavailableCount > 0 && (
                        <span className={styles.attention} title="Engine cards the sentence engine cannot currently generate">
                            {queue.unavailableCount} need attention
                        </span>
                    )}
                </td>
                {count(counts.new, styles.newCount)}
                {count(counts.learning, styles.learningCount)}
                {count(counts.review, styles.reviewCount)}
                <td className={styles.optionsCell}>
                    <button
                        type="button"
                        className={styles.optionsButton}
                        onClick={() => onOptions(node.deck.id)}
                        aria-label={`Options for ${node.deck.name}`}
                        title="Rename, options, delete"
                    >
                        ⚙
                    </button>
                </td>
            </tr>,
            ...node.children.flatMap((child) => renderRow(child)),
        ];
    }

    return (
        <table className={styles.table}>
            <thead>
                <tr>
                    <th className={styles.deckHeader}>Deck</th>
                    <th>New</th>
                    <th>Learning</th>
                    <th>Due</th>
                    <th aria-label="Deck options" />
                </tr>
            </thead>
            <tbody>{visibleRoots.flatMap((node) => renderRow(node))}</tbody>
        </table>
    );
}
