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

/**
 * Formats a duration in the browser's locale, in its one or two largest units, rounded down.
 */
export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return formatUnits([days, "day"], [hours % 24, "hour"]);
  if (hours > 0) return formatUnits([hours, "hour"], [minutes % 60, "minute"]);
  if (minutes > 0) return formatUnits([minutes, "minute"]);
  return formatUnits([Math.floor(seconds), "second"]);
}

function format(date: Date, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(undefined, options).format(date);
}

type Amount = [value: number, unit: "day" | "hour" | "minute" | "second"];

function formatUnits(first: Amount, second?: Amount): string {
  const amounts = second && second[0] > 0 ? [first, second] : [first];
  const parts = amounts.map(([value, unit]) =>
    new Intl.NumberFormat(undefined, {
      style: "unit",
      unit,
      unitDisplay: "long",
    }).format(value),
  );
  return new Intl.ListFormat(undefined, {
    type: "unit",
    style: "narrow",
  }).format(parts);
}
