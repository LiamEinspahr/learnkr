/* One rule of an alteration definition, with its conditions and operations. */

import type { EngineAlterationCondition, EngineAlterationOperation, EngineAlterationRule, EngineAlterationTarget } from "../../../../engine/structure/engine-alteration-definition/EngineAlterationDefinition";
import styles from "../../EnginePage.module.css";
import type { AlterationConditionType, AlterationOperationType, ConfigListMap } from "../../engineEditorTypes";
import { DangerButton, TagPicker, ValueListField } from "../editor-controls/EditorControls";
import { createCondition, createOperation, normalizeCondition, normalizeOperation } from "../../engineEditorForms";
import { alterationTargets, conditionDescriptions, conditionTypes, operationDescriptions, operationTypes } from "../../engineEditorOptions";

export function RuleEditorCard({
    rule,
    index,
    configLists,
    onChange,
    onRemove,
}: {
    rule: EngineAlterationRule;
    index: number;
    configLists: ConfigListMap;
    onChange: (updates: Partial<EngineAlterationRule>) => void;
    onRemove: () => void;
}) {
    function updateCondition(conditionIndex: number, condition: EngineAlterationCondition) {
        onChange({
            conditions: rule.conditions.map((item, index) =>
                index === conditionIndex ? condition : item
            ),
        });
    }

    function updateOperation(operationIndex: number, operation: EngineAlterationOperation) {
        onChange({
            operations: rule.operations.map((item, index) =>
                index === operationIndex ? operation : item
            ),
        });
    }

    return (
        <section className={styles.ruleEditorCard}>
            <div className={styles.ruleCardHeader}>
                <div>
                    <strong>{rule.id || `Rule ${index + 1}`}</strong>
                    <span>Priority {rule.priority} · {rule.conditions.length} conditions · {rule.operations.length} operations</span>
                </div>
                <DangerButton
                    label="Remove"
                    confirmLabel="Remove"
                    title={`Remove ${rule.id || `rule ${index + 1}`}?`}
                    message={<>Drops the rule along with its {rule.conditions.length} condition(s) and {rule.operations.length} operation(s).</>}
                    onConfirmed={onRemove}
                />
            </div>
            <div className={styles.ruleMetaGrid}>
                <label className={styles.formField}>
                    Rule Id
                    <input value={rule.id} onChange={(event) => onChange({ id: event.target.value })} required />
                </label>
                <label className={styles.formField}>
                    Priority
                    <input type="number" value={rule.priority} onChange={(event) => onChange({ priority: Number(event.target.value) || 0 })} />
                </label>
            </div>

            <div className={styles.ruleSubsection}>
                <div className={styles.ruleSubsectionHeader}>
                    <span>
                        <strong>Conditions</strong>
                        <small>All must match before operations run.</small>
                    </span>
                    <button type="button" className={styles.secondaryButton} onClick={() => onChange({ conditions: [...rule.conditions, createCondition()] })}>
                        Add Condition
                    </button>
                </div>
                {rule.conditions.length === 0 ? (
                    <p className={styles.emptyText}>No conditions. This rule will always run if it is reached.</p>
                ) : (
                    rule.conditions.map((condition, conditionIndex) => (
                        <ConditionEditor
                            key={`${rule.id}-condition-${conditionIndex}`}
                            condition={condition}
                            configLists={configLists}
                            onChange={(nextCondition) => updateCondition(conditionIndex, nextCondition)}
                            onRemove={() => onChange({ conditions: rule.conditions.filter((_, index) => index !== conditionIndex) })}
                        />
                    ))
                )}
            </div>

            <div className={styles.ruleSubsection}>
                <div className={styles.ruleSubsectionHeader}>
                    <span>
                        <strong>Operations</strong>
                        <small>Applied in this order to the target text.</small>
                    </span>
                    <button type="button" className={styles.secondaryButton} onClick={() => onChange({ operations: [...rule.operations, createOperation()] })}>
                        Add Operation
                    </button>
                </div>
                {rule.operations.length === 0 ? (
                    <p className={styles.emptyText}>No operations yet.</p>
                ) : (
                    rule.operations.map((operation, operationIndex) => (
                        <OperationEditor
                            key={`${rule.id}-operation-${operationIndex}`}
                            operation={operation}
                            onChange={(nextOperation) => updateOperation(operationIndex, nextOperation)}
                            onRemove={() => onChange({ operations: rule.operations.filter((_, index) => index !== operationIndex) })}
                        />
                    ))
                )}
            </div>

            <label className={styles.formField}>
                Rule Notes
                <textarea value={rule.notes} onChange={(event) => onChange({ notes: event.target.value })} rows={2} />
            </label>
        </section>
    );
}

function ConditionEditor({
    condition,
    configLists,
    onChange,
    onRemove,
}: {
    condition: EngineAlterationCondition;
    configLists: ConfigListMap;
    onChange: (condition: EngineAlterationCondition) => void;
    onRemove: () => void;
}) {
    function updateTarget(target: EngineAlterationTarget) {
        onChange({ ...condition, target } as EngineAlterationCondition);
    }

    return (
        <section className={styles.conditionCard}>
            <div className={styles.compactRuleRow}>
                <label className={styles.formField}>
                    Target
                    <select value={condition.target} onChange={(event) => updateTarget(event.target.value as EngineAlterationTarget)}>
                        {alterationTargets.map((target) => <option key={target} value={target}>{target}</option>)}
                    </select>
                </label>
                <label className={styles.formField}>
                    Condition
                    <select value={condition.type} onChange={(event) => onChange(normalizeCondition(condition, event.target.value as AlterationConditionType))}>
                        {conditionTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                    </select>
                </label>
                <span className={styles.ruleHint}>{conditionDescriptions[condition.type]}</span>
                <DangerButton
                    label="Remove"
                    confirmLabel="Remove"
                    title="Remove this condition?"
                    message={<>Drops the <code>{condition.type}</code> condition on <code>{condition.target}</code>. Removing a condition makes the rule match more broadly, not less.</>}
                    onConfirmed={onRemove}
                />
            </div>
            <div className={styles.ruleValueArea}>
                <ConditionValueEditor condition={condition} configLists={configLists} onChange={onChange} />
            </div>
        </section>
    );
}

function ConditionValueEditor({
    condition,
    configLists,
    onChange,
}: {
    condition: EngineAlterationCondition;
    configLists: ConfigListMap;
    onChange: (condition: EngineAlterationCondition) => void;
}) {
    switch (condition.type) {
        case "categoryIs":
            return (
                <TagPicker
                    label="Categories"
                    selectedTags={condition.values}
                    availableTags={configLists.morphemeCategories ?? []}
                    onChange={(values) => onChange({ ...condition, values })}
                />
            );
        case "hasTag":
        case "lacksTag":
            return (
                <TagPicker
                    label="Tag"
                    selectedTags={condition.value ? [condition.value] : []}
                    availableTags={configLists.tags ?? []}
                    onChange={(tags) => onChange({ ...condition, value: tags.at(-1) ?? "" })}
                />
            );
        case "hasBatchim":
            return (
                <label className={styles.formField}>
                    Value
                    <select value={String(condition.value)} onChange={(event) => onChange({ ...condition, value: event.target.value === "true" })}>
                        <option value="true">true</option>
                        <option value="false">false</option>
                    </select>
                </label>
            );
        case "finalBatchimIs":
        case "finalBatchimIsNot":
        case "baseEndsWith":
        case "stemEndsWith":
            return (
                <ValueListField
                    label="Values"
                    values={condition.values}
                    onChange={(values) => onChange({ ...condition, values })}
                />
            );
    }
}

function OperationEditor({
    operation,
    onChange,
    onRemove,
}: {
    operation: EngineAlterationOperation;
    onChange: (operation: EngineAlterationOperation) => void;
    onRemove: () => void;
}) {
    function updateTarget(target: EngineAlterationTarget) {
        onChange({ ...operation, target } as EngineAlterationOperation);
    }

    return (
        <section className={`${styles.conditionCard} ${styles.operationCard}`}>
            <div className={styles.compactRuleRow}>
                <label className={styles.formField}>
                    Target
                    <select value={operation.target} onChange={(event) => updateTarget(event.target.value as EngineAlterationTarget)}>
                        {alterationTargets.map((target) => <option key={target} value={target}>{target}</option>)}
                    </select>
                </label>
                <label className={styles.formField}>
                    Operation
                    <select value={operation.type} onChange={(event) => onChange(normalizeOperation(operation, event.target.value as AlterationOperationType))}>
                        {operationTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                    </select>
                </label>
                <span className={styles.ruleHint}>{operationDescriptions[operation.type]}</span>
                <DangerButton
                    label="Remove"
                    confirmLabel="Remove"
                    title="Remove this operation?"
                    message={<>Drops the <code>{operation.type}</code> operation on <code>{operation.target}</code>. Operations apply in order, so removing one changes what the rest receive.</>}
                    onConfirmed={onRemove}
                />
            </div>
            <div className={styles.ruleValueArea}>
                <OperationValueEditor operation={operation} onChange={onChange} />
            </div>
        </section>
    );
}

function OperationValueEditor({
    operation,
    onChange,
}: {
    operation: EngineAlterationOperation;
    onChange: (operation: EngineAlterationOperation) => void;
}) {
    switch (operation.type) {
        case "set":
        case "removeEnding":
        case "append":
        case "attachFinalConsonant":
        case "removeFinalBatchim":
            return (
                <label className={`${styles.formField} ${styles.compactValueField}`}>
                    Value
                    <input value={operation.value ?? ""} onChange={(event) => onChange({ ...operation, value: event.target.value })} />
                </label>
            );
        case "replaceEnding":
        case "replaceFinalBatchim":
            return (
                <div className={styles.compactValueGrid}>
                    <label className={`${styles.formField} ${styles.compactValueField}`}>
                        From
                        <input value={operation.from} onChange={(event) => onChange({ ...operation, from: event.target.value })} />
                    </label>
                    <label className={`${styles.formField} ${styles.compactValueField}`}>
                        To
                        <input value={operation.to} onChange={(event) => onChange({ ...operation, to: event.target.value })} />
                    </label>
                </div>
            );
        case "applyAEO":
            return (
                <label className={`${styles.formField} ${styles.compactValueField}`}>
                    Suffix
                    <input value={operation.suffix} onChange={(event) => onChange({ ...operation, suffix: event.target.value })} />
                </label>
            );
    }
}
