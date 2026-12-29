import { expect, test } from "vitest";
import { localize } from "./localize";

test("returns the text for a key", () => {
  expect(localize("app.name")).toBe("Camera Assistant");
});

test("fills in the values", () => {
  expect(localize("app.version", { version: "1.2.3" })).toBe("Version 1.2.3");
});

test("keeps a placeholder that has no value", () => {
  expect(localize("app.version")).toBe("Version {version}");
});

test("accepts only keys from the translation file", () => {
  // @ts-expect-error An unknown key is a type error; `npm run typecheck` checks this line.
  expect(() => localize("app.unknown")).toThrow();
});
