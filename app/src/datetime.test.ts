import { afterEach, expect, test, vi } from "vitest";
import {
  formatDate,
  formatDateTime,
  formatDuration,
  formatTime,
} from "./datetime";

const date = new Date("2024-01-31T20:15:30Z");

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

test("uses the local time zone", () => {
  vi.stubEnv("TZ", "UTC");
  expect(formatDate(date)).toContain("31");
  expect(formatTime(date)).toContain("15:30");

  // UTC+5:45, where it is already the next day.
  vi.stubEnv("TZ", "Asia/Kathmandu");
  expect(formatDate(date)).not.toContain("31");
  expect(formatTime(date)).toContain("00:30");
});

test("combines the date and the time", () => {
  expect(formatDateTime(date)).toContain(formatDate(date));
  expect(formatDateTime(date)).toContain(formatTime(date));
});

test.each([formatDate, formatTime, formatDateTime])(
  "%o uses the default locale",
  (format) => {
    const constructor = vi.spyOn(Intl, "DateTimeFormat");
    format(date);
    expect(constructor.mock.calls.map(([locale]) => locale)).toEqual([
      undefined,
    ]);
  },
);

test.each([
  [0, "0 seconds"],
  [1, "1 second"],
  [59.9, "59 seconds"],
  [60, "1 minute"],
  [3599, "59 minutes"],
  [3600, "1 hour"],
  [3659, "1 hour"],
  [2 * 3600 + 5 * 60 + 59, "2 hours 5 minutes"],
  [86_399, "23 hours 59 minutes"],
  [3 * 86_400, "3 days"],
  [3 * 86_400 + 59 * 60, "3 days"],
  [3 * 86_400 + 4 * 3600 + 59 * 60, "3 days 4 hours"],
])("formats a duration of %d seconds as %s", (seconds, text) => {
  const { NumberFormat, ListFormat } = Intl;
  vi.spyOn(Intl, "NumberFormat").mockImplementation(function (_, options) {
    return new NumberFormat("en", options);
  });
  vi.spyOn(Intl, "ListFormat").mockImplementation(function (_, options) {
    return new ListFormat("en", options);
  });
  expect(formatDuration(seconds)).toBe(text);
});

test("formats a duration in the default locale", () => {
  const numberFormat = vi.spyOn(Intl, "NumberFormat");
  const listFormat = vi.spyOn(Intl, "ListFormat");
  formatDuration(3660);
  expect(
    [...numberFormat.mock.calls, ...listFormat.mock.calls].map(
      ([locale]) => locale,
    ),
  ).toEqual([undefined, undefined, undefined]);
});
