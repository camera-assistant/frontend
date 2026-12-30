import { afterEach, expect, test, vi } from "vitest";
import { formatDate, formatDateTime, formatTime } from "./datetime";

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
