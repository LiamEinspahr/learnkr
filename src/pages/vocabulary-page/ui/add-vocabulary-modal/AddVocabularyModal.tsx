import Modal from "../../../../components/modal/Modal";
import type { VocabWord } from "../../../../types/VocabWord";
import type { VocabularyFormValues } from "../vocabulary-form/VocabularyForm";
import VocabularyForm from "../vocabulary-form/VocabularyForm";
import styles from "./AddVocabularyModal.module.css";

type AddVocabularyModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (newWord: VocabWord) => void;
};

const initialValues: VocabularyFormValues = {
  korean: "",
  english: "",
  honorificLevels: [],
  level: "beginner 1",
  needsReview: true,
  nuanceText: "",
  extraNotesText: "",
};

export default function AddVocabularyModal({
  isOpen,
  onClose,
  onSubmit,
}: AddVocabularyModalProps) {
  function handleSubmit(values: VocabularyFormValues) {
    const newVocab: VocabWord = {
      id: Date.now(),
      korean: values.korean,
      english: values.english,
      honorificLevels: values.honorificLevels,
      level: values.level,
      needsReview: values.needsReview,
      lastReviewed: new Date(),
      lastModified: new Date(),
      nuance: values.nuanceText,
      extraNotes: values.extraNotesText,
    };

    onSubmit(newVocab);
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
