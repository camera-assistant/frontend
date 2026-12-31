import { expect, test } from "vitest";
import { packagesOf } from "./build-licence-check";
import { ALLOWED, refusedPackages } from "./licences";

const packages = {
  "packages/api": { license: "GPL-3.0-only" },
  "node_modules/lit": { license: "MIT" },
  "node_modules/oak": { license: "BlueOak-1.0.0" },
  "node_modules/lit/node_modules/@scope/oak": { license: "BlueOak-1.0.0" },
};

test.each([
  [
    "an allowed package, the others only installed",
    ["node_modules/lit/index.js"],
    [],
  ],
  [
    "a package under BlueOak-1.0.0",
    ["node_modules/oak/index.js", "node_modules/oak/icon.svg?url"],
    ["node_modules/oak (BlueOak-1.0.0)"],
  ],
  [
    "a package inside another one",
    ["node_modules/lit/node_modules/@scope/oak/lib/index.js"],
    ["node_modules/lit/node_modules/@scope/oak (BlueOak-1.0.0)"],
  ],
  [
    "a package that the lock file does not list",
    ["node_modules/unknown/index.js"],
    ["node_modules/unknown (no licence)"],
  ],
  ["the project's own file", ["packages/api/src/index.ts"], []],
])("a build with %s", (_, files, refused) => {
  expect(refusedPackages(packagesOf(files, packages), ALLOWED)).toEqual(
    refused,
  );
});
