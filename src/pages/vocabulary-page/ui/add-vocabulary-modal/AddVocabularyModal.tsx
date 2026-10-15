import Modal from "../../../../components/modal/Modal";
import type { VocabularyEntryValues } from "../../../../flashcards/vocabulary/VocabularyFlashcards";
import type { VocabularyFormValues } from "../vocabulary-form/VocabularyForm";
import VocabularyForm from "../vocabulary-form/VocabularyForm";
import styles from "./AddVocabularyModal.module.css";

type AddVocabularyModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (values: VocabularyEntryValues) => void;
};

/* A brand new word gets a new flashcard, which is due until it is first answered. */
const initialValues: VocabularyFormValues = {
  korean: "",
  english: "",
  nuanceText: "",
  extraNotesText: "",
};

export default function AddVocabularyModal({
  isOpen,
  onClose,
  onSubmit,
}: AddVocabularyModalProps) {
  function handleSubmit(values: VocabularyFormValues) {
    onSubmit({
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
        form="add-vocabulary-form"
        className={styles.primaryButton}
      >
        Save Word
      </button>
    </>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Vocabulary"
      footer={footer}
    >
      <VocabularyForm
        formId="add-vocabulary-form"
        initialValues={initialValues}
        onSubmit={handleSubmit}
      />
    </Modal>
  );
}
