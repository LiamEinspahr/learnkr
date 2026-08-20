export class EngineRenderer {

    private id: string;
    private notes: string;

    constructor(
        id: string,
        notes: string
    ) {
        this.id = id;
        this.notes = notes;
    }

    public getId(): string {
        return this.id;
    }

    public setId(id: string): void {
        this.id = id;
    }

    public getNotes(): string {
        return this.notes;
    }

    public setNotes(notes: string): void {
        this.notes = notes;
    }

    public renderTemplate(template: string, resolvedSlotValues: Record<string, string>): string {
        const renderedTemplate = template.replace(/\{([^}]+)\}/g, (_placeholder, slotId: string) => {
            return resolvedSlotValues[slotId] ?? "";
        });

        return this.normalizeSpacing(renderedTemplate);
    }

    public renderPattern(
        koreanTemplate: string,
        englishTemplate: string,
        koreanSlotValues: Record<string, string>,
        englishSlotValues: Record<string, string>
    ): { korean: string; english: string } {
        return {
            korean: this.renderTemplate(koreanTemplate, koreanSlotValues),
            english: this.renderTemplate(englishTemplate, englishSlotValues),
        };
    }

    public normalizeSpacing(value: string): string {
        return value
            .replace(/\s+/g, " ")
            .replace(/\s+([,.!?])/g, "$1")
            .replace(/^[,.!?]\s*/g, "")
            .trim();
    }
}
