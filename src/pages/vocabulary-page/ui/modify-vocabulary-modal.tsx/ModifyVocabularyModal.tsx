import Modal from "../../../../components/modal/Modal";
import type { VocabularyEntryValues } from "../../../../flashcards/vocabulary/VocabularyFlashcards";
import type { VocabWordRow } from "../../../../types/VocabWord";
import type { VocabularyFormValues } from "../vocabulary-form/VocabularyForm";
import VocabularyForm from "../vocabulary-form/VocabularyForm";
import styles from "./ModifyVocabularyModal.module.css";

type ModifyVocabularyModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (noteId: string, values: VocabularyEntryValues) => void;
  wordToEdit: VocabWordRow | null;
};

function buildInitialValues(word: VocabWordRow): VocabularyFormValues {
  return {
    korean: word.korean,
    english: word.english,
    nuanceText: word.nuance,
    extraNotesText: word.extraNotes,
  };
}

/* Editing changes the note's fields only. The word's flashcard keeps its schedule, so fixing a
typo cannot reset or extend a review interval. */
export default function ModifyVocabularyModal({
  isOpen,
  onClose,
  onSubmit,
  wordToEdit,
}: ModifyVocabularyModalProps) {
  if (!wordToEdit) {
    return null;
  }

  function handleSubmit(values: VocabularyFormValues) {
    onSubmit(wordToEdit!.id, {
      korean: values.korean,
      english: values.english,
      nuance: values.nuanceText,
      extraNotes: values.extraNotesText,
    });
    onClose();
  }

    const footer = (
        <>
            <button
            type="button"
            className={styles.secondaryButton}
            onClick={onClose}
            >
            Cancel
            </button>

            <button
            type="submit"
            form="modify-vocabulary-form"
            className={styles.primaryButton}
            >
            Save Changes
            </button>
        </>
    );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Modify Vocabulary"
      footer={footer}
    >
      <VocabularyForm
        formId="modify-vocabulary-form"
        initialValues={buildInitialValues(wordToEdit)}
        onSubmit={handleSubmit}
      />
    </Modal>
  );
}
