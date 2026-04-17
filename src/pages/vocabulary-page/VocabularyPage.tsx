import type { VocabWord } from "../../types/VocabWord";
import type { Column } from "../../types/Column";


const columns: Column<VocabWord>[] = [
    {key: "id", label: "ID", isVisible: true},
    {key: "korean", label: "Korean", isVisible: true},
    {key: "english", label: "English", isVisible: true},
    {key: "honorificLevels", label: "Honorific Levels", isVisible: true},
    {key: "needsReview", label: "Needs Review?", isVisible: true},
    {key: "lastReviewed", label: "Last Reviewed", isVisible: true},
    {key: "lastModified", label: "id", isVisible: false},
    {key: "nuance", label: "Nuance", isVisible: false},
    {key: "extraNotes", label: "Extra Notes", isVisible: false},
]


export default function VocabularyPage() {

    return(
        <h1> Vocabulary Page </h1>
    );
}