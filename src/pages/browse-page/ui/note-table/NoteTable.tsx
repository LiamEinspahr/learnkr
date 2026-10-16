import { useMemo, useState } from "react";
import type { MouseEvent } from "react";
import type { FlashcardCollection } from "../../../../services/flashcardService";
import type { FlashcardCard } from "../../../../flashcards/structure/FlashcardCard";
import type { FlashcardNote } from "../../../../flashcards/structure/FlashcardNote";
import { getNoteSortText } from "../../../../flashcards/cycle/editing/NoteEditing";
import type { NoteSearchContext } from "../../../../flashcards/cycle/editing/NoteSearch";
import styles from "./NoteTable.module.css";

export type NoteTableSortKey = "sortField" | "notetype" | "cards" | "deck" | "due" | "modified";
export type NoteTableSort = { direction: "asc" | "desc"; key: NoteTableSortKey };

type NoteTableProps = {
    collection: FlashcardCollection;
    context: NoteSearchContext;
    currentId: string | null;
    notes: FlashcardNote[];
    onSelectionChange: (selectedIds: string[], currentId: string | null) => void;
    onSortChange: (sort: NoteTableSort) => void;
    selectedIds: string[];
    sort: NoteTableSort;
};

/* Rows are drawn in pages: a few thousand table rows is slow to lay out, and nobody scrolls past
the first few hundred results without narrowing the search. */
const PAGE_SIZE = 300;

type Row = {
    cards: FlashcardCard[];
    deck: string;
    /* Sort value and label for the Due column. */
    dueLabel: string;
    dueValue: number;
    note: FlashcardNote;
    notetype: string;
    sortText: string;
};

function describeDue(cards: FlashcardCard[]): { label: string; value: number } {
    const active = cards.filter((card) => !card.isSuspended);

    if (cards.length > 0 && active.length === 0) {
        return { label: "Suspended", value: Number.MAX_SAFE_INTEGER };
    }

    const dues = active.filter((card) => card.state !== "new" && card.due !== null).map((card) => card.due!.getTime());

    if (dues.length === 0) {
        return { label: "New", value: Number.MAX_SAFE_INTEGER - 1 };
    }

    const earliest = Math.min(...dues);

    return { label: new Date(earliest).toLocaleDateString(), value: earliest };
}

const COLUMNS: Array<{ key: NoteTableSortKey; label: string }> = [
    { key: "sortField", label: "Sort Field" },
    { key: "notetype", label: "Note Type" },
    { key: "cards", label: "Cards" },
    { key: "deck", label: "Deck" },
    { key: "due", label: "Due" },
    { key: "modified", label: "Modified" },
];

export default function NoteTable(props: NoteTableProps) {
    const { collection, context, currentId, notes, selectedIds, sort } = props;
    const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

    const rows = useMemo(() => {
        const built: Row[] = notes.map((note) => {
            const notetype = context.notetypesById.get(note.notetypeId);
            const cards = context.cardsByNoteId.get(note.id) ?? [];
            const deckNames = [...new Set(cards.map((card) => context.decksById.get(card.deckId)?.name ?? "?"))];
            const due = describeDue(cards);

            return {
                cards,
                deck: deckNames.length > 1 ? `(${deckNames.length} decks)` : deckNames[0] ?? "",
                dueLabel: due.label,
                dueValue: due.value,
                note,
                notetype: notetype?.name ?? "?",
                sortText: getNoteSortText(note, notetype),
            };
        });
        const compare = (a: Row, b: Row): number => {
            switch (sort.key) {
                case "sortField": return a.sortText.localeCompare(b.sortText);
                case "notetype": return a.notetype.localeCompare(b.notetype);
                case "cards": return a.cards.length - b.cards.length;
                case "deck": return a.deck.localeCompare(b.deck);
                case "due": return a.dueValue - b.dueValue;
                case "modified": return a.note.modifiedAt.getTime() - b.note.modifiedAt.getTime();
            }
        };

        built.sort((a, b) => (sort.direction === "asc" ? compare(a, b) : compare(b, a)));

        return built;
    }, [notes, context, sort]);

    const selected = new Set(selectedIds);
    const orderedIds = rows.map((row) => row.note.id);

    /* Click selects one note; Ctrl/⌘-click adds or removes one; Shift-click selects the range from
    the current note. The current note is the one the editor shows. */
    function handleRowClick(event: MouseEvent, noteId: string) {
        if (event.shiftKey && currentId) {
            const from = orderedIds.indexOf(currentId);
            const to = orderedIds.indexOf(noteId);

            if (from >= 0 && to >= 0) {
                const range = orderedIds.slice(Math.min(from, to), Math.max(from, to) + 1);

                props.onSelectionChange([...new Set([...selectedIds, ...range])], currentId);
                return;
            }
        }

        if (event.ctrlKey || event.metaKey) {
            if (selected.has(noteId)) {
                const remaining = selectedIds.filter((id) => id !== noteId);

                props.onSelectionChange(remaining, remaining.length === 1 ? remaining[0] : noteId === currentId ? null : currentId);
            } else {
                props.onSelectionChange([...selectedIds, noteId], noteId);
            }

            return;
        }

        props.onSelectionChange([noteId], noteId);
    }

    function toggleSort(key: NoteTableSortKey) {
        props.onSortChange(sort.key === key ? { direction: sort.direction === "asc" ? "desc" : "asc", key } : { direction: key === "modified" ? "desc" : "asc", key });
    }

    if (collection.notes.length === 0) {
        return <p className={styles.empty}>No notes yet. Use Add, or import an Anki file from the Review page.</p>;
    }

    return (
        <div className={styles.wrapper}>
            <table className={styles.table}>
                <thead>
                    <tr>
                        {COLUMNS.map((column) => (
                            <th key={column.key}>
                                <button type="button" className={styles.sortButton} onClick={() => toggleSort(column.key)}>
                                    {column.label}
                                    {sort.key === column.key && (sort.direction === "asc" ? " ▲" : " ▼")}
                                </button>
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.slice(0, visibleCount).map((row) => (
                        <tr
                            key={row.note.id}
                            className={`${styles.row} ${selected.has(row.note.id) ? styles.selected : ""} ${row.note.id === currentId ? styles.current : ""} ${row.dueLabel === "Suspended" ? styles.suspended : ""}`}
                            onMouseDown={(event) => {
                                if (event.shiftKey) {
                                    event.preventDefault();
                                }
                            }}
                            onClick={(event) => handleRowClick(event, row.note.id)}
                        >
                            <td className={styles.sortField} title={row.sortText}>{row.sortText || <span className={styles.muted}>(empty)</span>}</td>
                            <td>{row.notetype}</td>
                            <td className={styles.number}>{row.cards.length}</td>
                            <td>{row.deck}</td>
                            <td>{row.dueLabel}</td>
                            <td>{row.note.modifiedAt.toLocaleDateString()}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            {rows.length === 0 && <p className={styles.empty}>No notes match this search.</p>}
            {rows.length > visibleCount && (
                <button type="button" className={styles.more} onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}>
                    Show {Math.min(PAGE_SIZE, rows.length - visibleCount)} more of {rows.length - visibleCount} remaining
                </button>
            )}
        </div>
    );
}
