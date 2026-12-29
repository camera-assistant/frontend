// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from "vitest";

afterEach(() => {
  document.head.replaceChildren();
  vi.resetModules();
});

test("works at the root of a host", async () => {
  const { BASE_PATH, stripBase, withBase } = await load("./");

  expect(BASE_PATH).toBe("/");
  expect(withBase("/cameras")).toBe("/cameras");
  expect(stripBase("/cameras/front-door")).toBe("/cameras/front-door");
});

test("works under a path prefix", async () => {
  const { BASE_PATH, stripBase, withBase } = await load("/some/prefix/");

  expect(BASE_PATH).toBe("/some/prefix/");
  expect(withBase("/")).toBe("/some/prefix/");
  expect(withBase("/cameras")).toBe("/some/prefix/cameras");
  expect(stripBase("/some/prefix/")).toBe("/");
  expect(stripBase("/some/prefix/cameras")).toBe("/cameras");
  expect(stripBase("/some/prefixed/cameras")).toBe("/some/prefixed/cameras");
});

function load(baseHref: string) {
  const base = document.createElement("base");
  base.href = baseHref;
  document.head.append(base);
  return import("./base-path");
}
