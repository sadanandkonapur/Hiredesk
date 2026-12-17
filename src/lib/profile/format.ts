/**
 * Formats Postgres `date` values (YYYY-MM-DD) for display. Formatting is done in UTC so a
 * date never moves to the previous day in a timezone west of UTC.
 */

const MONTH_YEAR = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });

export function formatMonthYear(value: string): string {
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return value;
  return MONTH_YEAR.format(parsed);
}

/** "Jun 2019 – Present" for a current role, "Jun 2019 – Mar 2023", or just the start when there is no end. */
export function formatDateRange(start: string, end: string | null, isCurrent = false): string {
  const from = formatMonthYear(start);
  if (isCurrent) return `${from} – Present`;
  if (end) return `${from} – ${formatMonthYear(end)}`;
  return from;
}
