import { expect, test } from "vitest";
import { baseHref } from "./base-href";

test.each([
  ["/", "./"],
  ["/cameras", "./"],
  ["/cameras/", "../"],
  ["/cameras/front-door", "../"],
  ["/cameras/front-door/", "../../"],
])("%s has the base %s", (path, href) => {
  expect(baseHref(path)).toBe(href);
});

test.each(["/", "/cameras", "/cameras/front-door", "/cameras/front-door/"])(
  "the base of %s leads back to the app root under a prefix",
  (path) => {
    const page = `http://host/some/prefix${path}`;
    expect(new URL(baseHref(path), page).href).toBe("http://host/some/prefix/");
  },
);
