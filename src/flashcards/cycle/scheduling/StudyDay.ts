/* Study days, which are not calendar days. A day of study runs from the rollover hour to the
rollover hour (4am by default, as in Anki), so reviewing at 1am still counts as the night before
— otherwise a late session would make tomorrow's cards look a day overdue.

Everything here works in local time, because "today" is the user's today. Day arithmetic uses
setDate rather than adding 86,400,000 ms so a daylight-saving change cannot shift a due date by
an hour and push it across the rollover. */
export const DEFAULT_ROLLOVER_HOUR = 4;

const MILLISECONDS_PER_DAY = 86_400_000;

/* The moment the study day containing `date` began. */
export function getStudyDayStart(date: Date, rolloverHour: number = DEFAULT_ROLLOVER_HOUR): Date {
    const start = new Date(date);

    start.setHours(rolloverHour, 0, 0, 0);

    if (date.getTime() < start.getTime()) {
        start.setDate(start.getDate() - 1);
    }

    return start;
}

export function addStudyDays(studyDayStart: Date, days: number): Date {
    const result = new Date(studyDayStart);

    result.setDate(result.getDate() + days);

    return result;
}

/* Whole study days from `earlier` to `later`. Counted by calendar date of each study-day start,
so a 23- or 25-hour day around a clock change still counts as one. */
export function getStudyDaysBetween(
    earlier: Date,
    later: Date,
    rolloverHour: number = DEFAULT_ROLLOVER_HOUR
): number {
    const from = getStudyDayStart(earlier, rolloverHour);
    const to = getStudyDayStart(later, rolloverHour);
    const fromUtc = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
    const toUtc = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());

    return Math.round((toUtc - fromUtc) / MILLISECONDS_PER_DAY);
}

/* The due date for a card scheduled `days` study days after `now`. */
export function getReviewDueDate(
    now: Date,
    days: number,
    rolloverHour: number = DEFAULT_ROLLOVER_HOUR
): Date {
    return addStudyDays(getStudyDayStart(now, rolloverHour), days);
}
