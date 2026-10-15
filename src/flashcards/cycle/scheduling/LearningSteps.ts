/* Learning and relearning steps (rslib/src/scheduler/states/steps.rs).

A card's remainingSteps counts down to graduation. The index of the step it is on is derived from
it, so changing a preset's steps mid-way never strands a card on a step that no longer exists. */
const SECONDS_PER_DAY = 86_400;

export class LearningSteps {

    private steps: number[];

    constructor(stepsInMinutes: number[]) {
        this.steps = stepsInMinutes.filter((minutes) => minutes > 0);
    }

    public getCount(): number {
        return this.steps.length;
    }

    private getSecondsAt(index: number): number | null {
        const minutes = this.steps[index];

        return minutes === undefined ? null : Math.round(minutes * 60);
    }

    private getIndex(remainingSteps: number): number {
        return Math.max(0, this.steps.length - remainingSteps);
    }

    public getAgainDelaySeconds(): number | null {
        return this.getSecondsAt(0);
    }

    /* Hard repeats the current step — except on the first step, where repeating it would be the
    same as Again. There it is the midpoint of the first two steps, or 1.5× a lone step (capped
    at a day longer). Anki's 1m/10m default therefore shows Hard as 6m: (60 + 600) / 2 = 330s,
    and the real Anki 25.09 review log shows exactly that 330s. */
    public getHardDelaySeconds(remainingSteps: number): number | null {
        const index = this.getIndex(remainingSteps);
        const current = this.getSecondsAt(index) ?? this.getSecondsAt(this.steps.length - 1);

        if (current === null) {
            return null;
        }

        if (index !== 0) {
            return current;
        }

        const next = this.getSecondsAt(1);

        if (next !== null) {
            return Math.round((current + next) / 2);
        }

        return Math.min(Math.round(current * 1.5), current + SECONDS_PER_DAY);
    }

    /* Null means Good graduates the card. */
    public getGoodDelaySeconds(remainingSteps: number): number | null {
        return this.getSecondsAt(this.getIndex(remainingSteps) + 1);
    }
}

/* Learning delays get up to 25% extra, capped at five minutes, so a batch of new cards answered
together does not come back as a block. Day-length steps are left alone. */
export function applyLearningFuzz(delaySeconds: number, fuzzFactor: number): number {
    if (delaySeconds >= SECONDS_PER_DAY) {
        return delaySeconds;
    }

    return Math.round(delaySeconds + Math.min(delaySeconds * 0.25, 300) * fuzzFactor);
}
