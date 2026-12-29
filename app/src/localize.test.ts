import { expect, test } from "vitest";
import { localize } from "./localize";

test("returns the text for a key", () => {
  expect(localize("app.name")).toBe("Camera Assistant");
});

test("fills in the values", () => {
  expect(localize("session.token_name", { browser: "Firefox" })).toBe(
    "Web interface (Firefox)",
  );
});

test("keeps a placeholder that has no value", () => {
  expect(localize("session.token_name")).toBe("Web interface ({browser})");
});

test("accepts only keys from the translation file", () => {
  // @ts-expect-error An unknown key is a type error; `npm run typecheck` checks this line.
  expect(() => localize("app.unknown")).toThrow();
});
