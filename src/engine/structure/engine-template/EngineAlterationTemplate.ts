import type { EngineAlterationKind, EngineAlterationRule } from "../engine-alteration-definition/EngineAlterationDefinition";

export class EngineAlterationTemplate {

    private canChangeHostWord: boolean;
    private defaultKind: EngineAlterationKind;
    private defaultKorean: string;
    private defaultVariants: Record<string, string>;
    private defaultOperationTypes: string[];
    private defaultTarget: string;
    private id: string;
    private isEnabled: boolean;
    private label: string;
    private notes: string;
    private requiredConditionTypes: string[];
    private requiredOperationTypes: string[];
    private templateRules: EngineAlterationRule[];

    constructor(
        id: string,
        label: string,
        defaultKind: EngineAlterationKind,
        defaultTarget: string,
        canChangeHostWord: boolean,
        requiredConditionTypes: string[],
        requiredOperationTypes: string[],
        defaultOperationTypes: string[],
        isEnabled: boolean,
        notes: string,
        templateRules: EngineAlterationRule[] = [],
        /* The Korean surface form and the axes the definition claims. Without these a loaded
        template produced a rule set with no ending attached to it and no axis to fire on. */
        defaultKorean: string = "",
        defaultVariants: Record<string, string> = {}
    ) {
        this.id = id;
        this.label = label;
        this.defaultKind = defaultKind;
        this.defaultTarget = defaultTarget;
        this.canChangeHostWord = canChangeHostWord;
        this.requiredConditionTypes = requiredConditionTypes;
        this.requiredOperationTypes = requiredOperationTypes;
        this.defaultOperationTypes = defaultOperationTypes;
        this.isEnabled = isEnabled;
        this.notes = notes;
        this.templateRules = templateRules;
        this.defaultKorean = defaultKorean;
        this.defaultVariants = defaultVariants;
    }

    public getCanChangeHostWord(): boolean {
        return this.canChangeHostWord;
    }

    public setCanChangeHostWord(canChangeHostWord: boolean): void {
        this.canChangeHostWord = canChangeHostWord;
    }

    public getDefaultKind(): EngineAlterationKind {
        return this.defaultKind;
    }

    public setDefaultKind(defaultKind: EngineAlterationKind): void {
        this.defaultKind = defaultKind;
    }

    public getDefaultKorean(): string {
        return this.defaultKorean;
    }

    public setDefaultKorean(defaultKorean: string): void {
        this.defaultKorean = defaultKorean;
    }

    public getDefaultVariants(): Record<string, string> {
        return this.defaultVariants;
    }

    public setDefaultVariants(defaultVariants: Record<string, string>): void {
        this.defaultVariants = defaultVariants;
    }

    public getDefaultOperationTypes(): string[] {
        return this.defaultOperationTypes;
    }

    public setDefaultOperationTypes(defaultOperationTypes: string[]): void {
        this.defaultOperationTypes = defaultOperationTypes;
    }

    public getDefaultTarget(): string {
        return this.defaultTarget;
    }

    public setDefaultTarget(defaultTarget: string): void {
        this.defaultTarget = defaultTarget;
    }

    public getId(): string {
        return this.id;
    }

    public setId(id: string): void {
        this.id = id;
    }

    public getIsEnabled(): boolean {
        return this.isEnabled;
    }

    public setIsEnabled(isEnabled: boolean): void {
        this.isEnabled = isEnabled;
    }

    public getLabel(): string {
        return this.label;
    }

    public setLabel(label: string): void {
        this.label = label;
    }

    public getNotes(): string {
        return this.notes;
    }

    public setNotes(notes: string): void {
        this.notes = notes;
    }

    public getRequiredConditionTypes(): string[] {
        return this.requiredConditionTypes;
    }

    public setRequiredConditionTypes(requiredConditionTypes: string[]): void {
        this.requiredConditionTypes = requiredConditionTypes;
    }

    public getRequiredOperationTypes(): string[] {
        return this.requiredOperationTypes;
    }

    public setRequiredOperationTypes(requiredOperationTypes: string[]): void {
        this.requiredOperationTypes = requiredOperationTypes;
    }

    public getTemplateRules(): EngineAlterationRule[] {
        return this.templateRules;
    }

    public setTemplateRules(templateRules: EngineAlterationRule[]): void {
        this.templateRules = templateRules;
    }
}
