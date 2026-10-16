import { useState } from "react";
import Modal from "../../../../components/modal/Modal";
import editingStyles from "../../../../components/flashcard-editing/FlashcardEditing.module.css";
import { useConfirm } from "../../../../components/confirm-dialog/useConfirm";
import { auth } from "../../../../lib/firebase";
import { saveFlashcardChanges } from "../../../../services/flashcardService";
import type { FlashcardCollection } from "../../../../services/flashcardService";
import {
    clonePreset,
    formatSteps,
    isProtectedDeck,
    isProtectedDeckConfig,
    normalizeDeckName,
    parseSteps,
    planDeleteDeck,
    planDeletePreset,
    planRenameDeck,
    validateDeckConfig,
} from "../../../../flashcards/cycle/editing/DeckEditing";
import { nextAvailableName } from "../../../../flashcards/cycle/editing/NotetypeEditing";
import { getDeckWithDescendants } from "../../../../flashcards/cycle/queue/DeckTree";
import { DEFAULT_DECK_CONFIG_ID } from "../../../../flashcards/defaults/BuiltInFlashcardDefaults";
import type { FlashcardDeck, FlashcardDeckConfig } from "../../../../flashcards/structure/FlashcardDeck";
import styles from "./DeckSettingsDialog.module.css";

type DeckSettingsDialogProps = {
    collection: FlashcardCollection;
    deckId: string;
    onChanged: () => void;
    onClose: () => void;
};

type StepsDraft = { learning: string; relearning: string };

/* One deck's settings: its name (renaming with "::" moves it), description, and options — the
preset it uses, which may be shared with other decks — plus deleting it. Nothing is written until
Save, except Delete, which asks first. Mounted only while open. */
export default function DeckSettingsDialog({ collection, deckId, onChanged, onClose }: DeckSettingsDialogProps) {
    const confirm = useConfirm();
    const deck = collection.decks.find((candidate) => candidate.id === deckId);
    const [name, setName] = useState(deck?.name ?? "");
    const [description, setDescription] = useState(deck?.description ?? "");
    const [deckConfigId, setDeckConfigId] = useState(deck?.deckConfigId ?? DEFAULT_DECK_CONFIG_ID);
    const [configs, setConfigs] = useState<FlashcardDeckConfig[]>(collection.deckConfigs);
    const [deletedConfigIds, setDeletedConfigIds] = useState<string[]>([]);
    const [stepsDrafts, setStepsDrafts] = useState<Record<string, StepsDraft>>({});
    const [error, setError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    if (!deck) {
        return null;
    }

    const config = configs.find((candidate) => candidate.id === deckConfigId) ?? configs.find((candidate) => candidate.id === DEFAULT_DECK_CONFIG_ID) ?? configs[0];
    const steps: StepsDraft = stepsDrafts[config.id] ?? { learning: formatSteps(config.learningStepsMinutes), relearning: formatSteps(config.relearningStepsMinutes) };
    const usersOf = (id: string) => collection.decks.filter((candidate) => (candidate.id === deck.id ? deckConfigId : candidate.deckConfigId) === id).length;
    const branch = getDeckWithDescendants(collection.decks, deck);
    const branchIds = new Set(branch.map((candidate) => candidate.id));
    const cardCount = collection.cards.filter((card) => branchIds.has(card.deckId)).length;

    function changeConfig(change: Partial<FlashcardDeckConfig>) {
        setConfigs(configs.map((candidate) => (candidate.id === config.id ? { ...candidate, ...change } : candidate)));
    }

    function addPreset() {
        const created = clonePreset(config, nextAvailableName(`${config.name} copy`, configs.map((candidate) => candidate.name)), configs);

        setConfigs([...configs, created]);
        setDeckConfigId(created.id);
    }

    function deletePreset() {
        if (isProtectedDeckConfig(config.id)) {
            return;
        }

        const isNew = !collection.deckConfigs.some((candidate) => candidate.id === config.id);

        setConfigs(configs.filter((candidate) => candidate.id !== config.id));

        if (!isNew) {
            setDeletedConfigIds([...deletedConfigIds, config.id]);
        }

        setDeckConfigId(DEFAULT_DECK_CONFIG_ID);
    }

    async function save() {
        const user = auth.currentUser;

        if (!user || !deck || isSaving) {
            return;
        }

        const now = new Date();
        const withSteps: FlashcardDeckConfig[] = [];

        for (const candidate of configs) {
            const draft = stepsDrafts[candidate.id];

            if (!draft) {
                withSteps.push(candidate);
                continue;
            }

            const learning = parseSteps(draft.learning);
            const relearning = parseSteps(draft.relearning);

            if (!learning || !relearning) {
                setError(`Steps in "${candidate.name}" must look like "1m 10m" (s, m, h or d).`);
                return;
            }

            withSteps.push({ ...candidate, learningStepsMinutes: learning, relearningStepsMinutes: relearning });
        }

        const changedConfigs = withSteps.filter((candidate) => {
            const original = collection.deckConfigs.find((existing) => existing.id === candidate.id);

            return !original || JSON.stringify(original) !== JSON.stringify(candidate);
        });
        const problems = changedConfigs.flatMap((candidate) => validateDeckConfig(candidate, withSteps).map((problem) => `${candidate.name}: ${problem}`));

        if (problems.length > 0) {
            setError(problems.join(" "));
            return;
        }

        const updates = new Map<string, FlashcardDeck>();

        if (normalizeDeckName(name) !== deck.name) {
            const plan = planRenameDeck(deck.id, name, collection.decks, now);

            if (plan.error !== null) {
                setError(plan.error);
                return;
            }

            plan.decks.forEach((changed) => updates.set(changed.id, changed));
        }

        for (const id of deletedConfigIds) {
            (planDeletePreset(id, collection.decks, now) ?? []).forEach((moved) => updates.set(moved.id, { ...(updates.get(moved.id) ?? moved), deckConfigId: moved.deckConfigId, modifiedAt: now }));
        }

        const current = updates.get(deck.id) ?? deck;

        if (current !== deck || description !== deck.description || deckConfigId !== deck.deckConfigId) {
            updates.set(deck.id, { ...current, deckConfigId, description, modifiedAt: now });
        }

        setIsSaving(true);
        setError(null);

        try {
            await saveFlashcardChanges(user.uid, { deckConfigs: changedConfigs, decks: [...updates.values()], deletedDeckConfigIds: deletedConfigIds });
            onChanged();
        } catch (saveError) {
            console.error("Failed to save deck settings:", saveError);
            setError("The changes could not be saved.");
            setIsSaving(false);
        }
    }

    async function deleteDeck() {
        const user = auth.currentUser;

        if (!user || !deck) {
            return;
        }

        const plan = planDeleteDeck({ cards: collection.cards, deckId: deck.id, decks: collection.decks, notes: collection.notes, now: new Date() });

        if (!plan) {
            return;
        }

        const subdecks = plan.deletedDeckIds.length - 1;
        const shouldDelete = await confirm({
            confirmLabel: "Delete Deck",
            message: [
                `“${deck.name}”${subdecks > 0 ? ` and its ${subdecks} subdeck${subdecks === 1 ? "" : "s"}` : ""} will be deleted`,
                plan.deletedCardIds.length > 0 ? `, with ${plan.deletedCardIds.length} card${plan.deletedCardIds.length === 1 ? "" : "s"} (${plan.deletedNoteIds.length} note${plan.deletedNoteIds.length === 1 ? "" : "s"})` : "",
                ". Review history is kept.",
                plan.movedDecks.length > 0 ? ` ${plan.movedDecks.map((moved) => moved.name).join(" and ")} cannot be deleted and will move to the top level.` : "",
            ].join(""),
            title: "Delete deck?",
        });

        if (!shouldDelete) {
            return;
        }

        setIsSaving(true);

        try {
            await saveFlashcardChanges(user.uid, {
                decks: plan.movedDecks,
                deletedCardIds: plan.deletedCardIds,
                deletedDeckIds: plan.deletedDeckIds,
                deletedNoteIds: plan.deletedNoteIds,
            });
            onChanged();
        } catch (deleteError) {
            console.error("Failed to delete deck:", deleteError);
            setError("The deck could not be deleted.");
            setIsSaving(false);
        }
    }

    const footer = (
        <>
            <button
                type="button"
                className={editingStyles.dangerButton}
                onClick={() => { deleteDeck().catch(console.error); }}
                disabled={isSaving || isProtectedDeck(deck.id)}
                title={isProtectedDeck(deck.id) ? "This deck is used by the app and cannot be deleted" : undefined}
            >
                Delete Deck
            </button>
            <div className={editingStyles.spacer} />
            <button type="button" className={editingStyles.button} onClick={onClose} disabled={isSaving}>Cancel</button>
            <button type="button" className={editingStyles.primaryButton} onClick={() => { save().catch(console.error); }} disabled={isSaving}>
                {isSaving ? "Saving…" : "Save"}
            </button>
        </>
    );

    return (
        <Modal isOpen onClose={onClose} title="Deck Settings" footer={footer} className={styles.dialog}>
            <div className={editingStyles.stack}>
                <label className={editingStyles.stack}>
                    <span className={editingStyles.label}>Name</span>
                    <input className={editingStyles.input} value={name} onChange={(event) => setName(event.target.value)} />
                    <span className={editingStyles.hint}>
                        Use :: to move it under another deck. {branch.length > 1 && `Its ${branch.length - 1} subdeck${branch.length === 2 ? " moves" : "s move"} with it. `}
                        {cardCount} card{cardCount === 1 ? "" : "s"} in this deck{branch.length > 1 ? " and its subdecks" : ""}.
                    </span>
                </label>

                <label className={editingStyles.stack}>
                    <span className={editingStyles.label}>Description</span>
                    <textarea className={styles.description} value={description} onChange={(event) => setDescription(event.target.value)} />
                </label>

                <div className={styles.section}>
                    <div className={editingStyles.row}>
                        <span className={editingStyles.label}>Options preset</span>
                        <select className={`${editingStyles.select} ${styles.grow}`} value={config.id} onChange={(event) => setDeckConfigId(event.target.value)}>
                            {configs.map((candidate) => (
                                <option key={candidate.id} value={candidate.id}>
                                    {candidate.name} ({usersOf(candidate.id)} deck{usersOf(candidate.id) === 1 ? "" : "s"})
                                </option>
                            ))}
                        </select>
                        <button type="button" className={editingStyles.smallButton} onClick={addPreset}>Clone Preset</button>
                        <button
                            type="button"
                            className={editingStyles.smallButton}
                            onClick={deletePreset}
                            disabled={isProtectedDeckConfig(config.id)}
                            title={isProtectedDeckConfig(config.id) ? "Built-in presets cannot be deleted" : "Decks using it switch to Default"}
                        >
                            Delete Preset
                        </button>
                    </div>
                    <p className={editingStyles.hint}>
                        A preset can be shared; changing it changes every deck that uses it
                        {usersOf(config.id) > 1 ? ` (${usersOf(config.id)} decks use this one)` : ""}.
                    </p>

                    <div className={styles.grid}>
                        <label className={styles.field}>
                            <span>Preset name</span>
                            <input className={editingStyles.input} value={config.name} onChange={(event) => changeConfig({ name: event.target.value })} />
                        </label>
                        <label className={styles.field}>
                            <span>New cards per day</span>
                            <input className={editingStyles.input} type="number" min={0} value={config.newCardsPerDay} onChange={(event) => changeConfig({ newCardsPerDay: event.target.valueAsNumber })} />
                        </label>
                        <label className={styles.field}>
                            <span>Maximum reviews per day</span>
                            <input className={editingStyles.input} type="number" min={0} value={config.reviewsPerDay} onChange={(event) => changeConfig({ reviewsPerDay: event.target.valueAsNumber })} />
                        </label>
                        <label className={styles.field}>
                            <span>Learning steps</span>
                            <input className={editingStyles.input} value={steps.learning} placeholder="1m 10m" onChange={(event) => setStepsDrafts({ ...stepsDrafts, [config.id]: { ...steps, learning: event.target.value } })} />
                        </label>
                        <label className={styles.field}>
                            <span>Relearning steps</span>
                            <input className={editingStyles.input} value={steps.relearning} placeholder="10m" onChange={(event) => setStepsDrafts({ ...stepsDrafts, [config.id]: { ...steps, relearning: event.target.value } })} />
                        </label>
                        <label className={styles.field}>
                            <span>Desired retention</span>
                            <input className={editingStyles.input} type="number" min={0.7} max={0.99} step={0.01} value={config.desiredRetention} onChange={(event) => changeConfig({ desiredRetention: event.target.valueAsNumber })} />
                        </label>
                        <label className={styles.field}>
                            <span>Maximum interval (days)</span>
                            <input className={editingStyles.input} type="number" min={1} value={config.maximumIntervalDays} onChange={(event) => changeConfig({ maximumIntervalDays: event.target.valueAsNumber })} />
                        </label>
                    </div>
                </div>

                {error && <p className={editingStyles.error}>{error}</p>}
            </div>
        </Modal>
    );
}
