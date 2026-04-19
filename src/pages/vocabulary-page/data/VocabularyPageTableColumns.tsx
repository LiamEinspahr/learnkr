import type { VocabWord } from "../../../types/VocabWord";
import type { Column } from "../../../types/Column";

export const HeaderColumns: Column<VocabWord>[] = [
  { key: "id", label: "ID", isVisible: true },
  { key: "korean", label: "Korean", isVisible: true },
  { key: "english", label: "English", isVisible: true },
  { key: "honorificLevels", label: "Honorific Levels", isVisible: true },
  { key: "needsReview", label: "Needs Review?", isVisible: true },
  { key: "lastReviewed", label: "Last Reviewed", isVisible: true },
  { key: "lastModified", label: "Last Modified", isVisible: false },
  { key: "level", label: "Level", isVisible: true },
  { key: "nuance", label: "Nuance", isVisible: false },
  { key: "extraNotes", label: "Extra Notes", isVisible: false },
];
