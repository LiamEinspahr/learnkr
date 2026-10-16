import type { EngineVariantOptions, EngineVariantSelection } from "../../engine/structure/engine-variant/EngineVariant";
import { getPatternVariantGroups } from "../../flashcards/cycle/engine/EngineCardGeneration";
import type { EngineRuntime } from "../../flashcards/cycle/engine/EngineCardGeneration";
import type { EngineCardInstructions } from "../../flashcards/structure/FlashcardNote";
import styles from "./FlashcardEditing.module.css";
import engineStyles from "./EngineInstructionsEditor.module.css";

type EngineInstructionsEditorProps = {
    error: string | null;
    instructions: EngineCardInstructions | null;
    onChange: (instructions: EngineCardInstructions) => void;
    runtime: EngineRuntime | null;
};

/* What an engine note stores: the pattern from the Engine page, an optional generation profile,
and any variations every card of the note should hold fixed. The sentence itself is generated
each time a card is shown. */
export default function EngineInstructionsEditor({ error, instructions, onChange, runtime }: EngineInstructionsEditorProps) {
    if (error) {
        return <p className={styles.error}>{error}</p>;
    }

    if (!runtime) {
        return <p className={styles.hint}>Loading the sentence engine…</p>;
    }

    const patterns = runtime.structure.getPatterns().filter((pattern) => pattern.getIsEnabled() || pattern.getId() === instructions?.patternId);
    const profiles = runtime.structure.getGenerationProfiles().filter((profile) => profile.getIsEnabled() || profile.getId() === instructions?.generationProfileId);
    const current: EngineCardInstructions = instructions ?? { generationProfileId: null, patternId: "", pinnedVariants: {} };
    const selectedPattern = patterns.find((pattern) => pattern.getId() === current.patternId);
    /* Only the groups this pattern varies by can be fixed. */
    const responsive = selectedPattern ? getPatternVariantGroups(runtime, selectedPattern.getId()) : new Set<string>();
    const allGroups = runtime.structure.getVariantGroups();
    const patternGroups = Object.fromEntries(Object.entries(allGroups).filter(([group]) => responsive.has(group)));

    return (
        <div className={engineStyles.box}>
            <label className={styles.stack}>
                <span className={styles.label}>Pattern</span>
                <select
                    className={styles.select}
                    value={current.patternId}
                    onChange={(event) => {
                        const next = patterns.find((pattern) => pattern.getId() === event.target.value);
                        const nextGroups = next ? getPatternVariantGroups(runtime, next.getId()) : new Set<string>();
                        const pinnedVariants = Object.fromEntries(Object.entries(current.pinnedVariants).filter(([group]) => nextGroups.has(group)));

                        onChange({ ...current, patternId: event.target.value, pinnedVariants });
                    }}
                >
                    <option value="" disabled>Choose a pattern from the Engine page…</option>
                    {[...patterns].sort((a, b) => a.getId().localeCompare(b.getId())).map((pattern) => (
                        <option key={pattern.getId()} value={pattern.getId()}>
                            {pattern.getId()}{pattern.getIsEnabled() ? "" : " (disabled)"}
                        </option>
                    ))}
                </select>
                {selectedPattern && <span className={engineStyles.template}>{selectedPattern.getKoreanTemplate()}</span>}
            </label>

            <label className={styles.stack}>
                <span className={styles.label}>Generation profile</span>
                <select
                    className={styles.select}
                    value={current.generationProfileId ?? ""}
                    onChange={(event) => onChange({ ...current, generationProfileId: event.target.value || null })}
                >
                    <option value="">None (speech level and tense vary freely)</option>
                    {profiles.map((profile) => <option key={profile.getId()} value={profile.getId()}>{profile.getId()}</option>)}
                </select>
            </label>

            <div className={styles.stack}>
                <span className={styles.label}>Fixed variations</span>
                {!selectedPattern ? (
                    <span className={styles.hint}>Choose a pattern to see what it can vary.</span>
                ) : Object.keys(patternGroups).length === 0 && Object.keys(current.pinnedVariants).length === 0 ? (
                    <span className={styles.hint}>Nothing about this pattern can be fixed: changing its tense or speech level does not change what it generates.</span>
                ) : (
                    <>
                        <VariantPicker
                            groups={patternGroups}
                            selection={current.pinnedVariants}
                            onChange={(pinnedVariants) => onChange({ ...current, pinnedVariants })}
                        />
                        <span className={styles.hint}>Every card of this note uses these. Card types can fix more in the note type manager.</span>
                    </>
                )}
            </div>
        </div>
    );
}

type VariantPickerProps = {
    groups: EngineVariantOptions;
    onChange: (selection: EngineVariantSelection) => void;
    selection: EngineVariantSelection;
};

/* One choice per variant group: "Any" (rolled each time) or a fixed value. A value the engine no
longer offers stays listed, marked, so the card's "needs attention" reason can be seen and fixed. */
export function VariantPicker({ groups, onChange, selection }: VariantPickerProps) {
    const groupNames = [...new Set([...Object.keys(groups), ...Object.keys(selection)])];

    if (groupNames.length === 0) {
        return <span className={styles.hint}>The engine defines no variant groups.</span>;
    }

    return (
        <div className={engineStyles.variants}>
            {groupNames.map((group) => {
                const values = groups[group] ?? [];
                const value = selection[group] ?? "";

                return (
                    <label key={group} className={engineStyles.variant}>
                        <span>{group}</span>
                        <select
                            className={styles.select}
                            value={value}
                            onChange={(event) => {
                                const next = { ...selection };

                                if (event.target.value === "") {
                                    delete next[group];
                                } else {
                                    next[group] = event.target.value;
                                }

                                onChange(next);
                            }}
                        >
                            <option value="">Any</option>
                            {values.map((option) => <option key={option} value={option}>{option}</option>)}
                            {value !== "" && !values.includes(value) && <option value={value}>{value} (no longer offered)</option>}
                        </select>
                    </label>
                );
            })}
        </div>
    );
}
