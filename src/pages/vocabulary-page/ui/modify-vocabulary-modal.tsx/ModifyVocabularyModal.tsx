import Modal from "../../../../components/modal/Modal";
import type { VocabWord } from "../../../../types/VocabWord";
import type { VocabularyFormValues } from "../vocabulary-form/VocabularyForm";
import VocabularyForm from "../vocabulary-form/VocabularyForm";
import { isReviewExpired, withReviewCheckbox } from "../../vocabularyReview";
import styles from "./ModifyVocabularyModal.module.css";

type ModifyVocabularyModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (updatedWord: VocabWord) => void;
  wordToEdit: VocabWord | null;
};

function buildInitialValues(word: VocabWord): VocabularyFormValues {
  return {
    korean: word.korean,
    english: word.english,
    isReviewed: !isReviewExpired(word.lastReviewed),
    nuanceText: word.nuance,
    extraNotesText: word.extraNotes,
  };
}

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
    const reviewedWord = withReviewCheckbox(wordToEdit!, values.isReviewed);

    const updatedWord: VocabWord = {
        ...reviewedWord,
        korean: values.korean,
        english: values.english,
        nuance: values.nuanceText,
        extraNotes: values.extraNotesText,
        lastModified: new Date(),
    };

    onSubmit(updatedWord);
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
