import type { VocabWordRow } from "../../../types/VocabWord";
import type { Column } from "../../../types/Column";

/* Every column the table has. The list is short enough now that all of them are on by default —
the hidden-by-default entries existed because most of these columns were engine metadata nobody
wanted to look at. */
export const HeaderColumns: Column<VocabWordRow>[] = [
  { key: "id", label: "ID", isVisible: true },
  { key: "korean", label: "Korean", isVisible: true },
  { key: "english", label: "English", isVisible: true },
  { key: "needsReview", label: "Needs Review?", isVisible: true },
  { key: "due", label: "Due", isVisible: true },
  { key: "cardState", label: "Card State", isVisible: true },
  { key: "lastReviewed", label: "Last Reviewed", isVisible: true },
  { key: "lastModified", label: "Last Modified", isVisible: true },
  { key: "nuance", label: "Nuance", isVisible: true },
  { key: "extraNotes", label: "Extra Notes", isVisible: true },
];
