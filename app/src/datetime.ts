/**
 * Formats the date in the browser's locale and time zone.
 */
export function formatDate(date: Date): string {
  return format(date, { dateStyle: "medium" });
}

/**
 * Formats the time of day in the browser's locale and time zone.
 */
export function formatTime(date: Date): string {
  return format(date, { timeStyle: "medium" });
}

/**
 * Formats the date and the time of day in the browser's locale and time zone.
 */
export function formatDateTime(date: Date): string {
  return format(date, { dateStyle: "medium", timeStyle: "medium" });
}

function format(date: Date, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(undefined, options).format(date);
}
