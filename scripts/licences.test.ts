import { describe, expect, test } from "vitest";
import {
  ALLOWED,
  ALLOWED_OUTSIDE_BUILD,
  installedPackages,
  isAllowed,
  refusedPackages,
} from "./licences";

describe("a licence expression", () => {
  test.each([
    "Apache-2.0",
    "MIT",
    "BSD-2-Clause",
    "BSD-3-Clause",
    "ISC",
    "Zlib",
    "Unicode-3.0",
    "MPL-2.0",
    "CDLA-Permissive-2.0",
    "(MIT OR GPL-3.0-only)",
    "GPL-3.0-only OR MIT",
    "MIT AND ISC",
    "(GPL-3.0-only OR (MIT AND ISC)) AND Zlib",
    "MIT OR ISC AND GPL-3.0-only",
  ])("%s is allowed", (expression) => {
    expect(isAllowed(expression, ALLOWED)).toBe(true);
  });

  test.each([
    undefined,
    "",
    "GPL-3.0-only",
    "MIT AND GPL-3.0-only",
    "GPL-3.0-only AND MIT",
    "GPL-3.0-only OR AGPL-3.0-only",
    "(MIT OR ISC) AND GPL-3.0-only",
    "((MIT AND GPL-3.0-only) OR AGPL-3.0-only)",
    "GPL-3.0-only AND (MIT OR ISC",
    "(GPL-3.0-only OR MIT",
    "MIT OR ISC)",
    "SEE LICENSE IN LICENSE",
    "UNLICENSED",
    "Apache-2.0 WITH LLVM-exception",
    "Made-Up-1.0",
    "mit",
  ])("%s is refused", (expression) => {
    expect(isAllowed(expression, ALLOWED)).toBe(false);
  });

  test("BlueOak-1.0.0 is allowed outside the build only", () => {
    expect(isAllowed("BlueOak-1.0.0", ALLOWED_OUTSIDE_BUILD)).toBe(true);
    expect(isAllowed("BlueOak-1.0.0", ALLOWED)).toBe(false);
  });
});

describe("the packages of a lock file", () => {
  test("pass with an allowed licence, BlueOak-1.0.0 included", () => {
    const packages = {
      "node_modules/one": { license: "MIT" },
      "node_modules/two": { license: "BlueOak-1.0.0" },
    };
    expect(refusedPackages(packages, ALLOWED_OUTSIDE_BUILD)).toEqual([]);
  });

  test("are named when their licence is refused or missing", () => {
    const packages = {
      "node_modules/good": { license: "MIT" },
      "node_modules/good/node_modules/@scope/bad": { license: "GPL-3.0-only" },
      "node_modules/silent": {},
    };
    expect(refusedPackages(packages, ALLOWED_OUTSIDE_BUILD)).toEqual([
      "node_modules/good/node_modules/@scope/bad (GPL-3.0-only)",
      "node_modules/silent (no licence)",
    ]);
  });

  test("leave out the project's own", () => {
    const installed = {
      "node_modules/one": { license: "MIT" },
      "app/node_modules/two": { license: "MIT" },
    };
    const packages = {
      "": {},
      app: {},
      "node_modules/@camera-assistant/app": { link: true },
      ...installed,
    };
    expect(installedPackages(packages)).toEqual(installed);
  });
});
