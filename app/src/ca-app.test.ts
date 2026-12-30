// @vitest-environment happy-dom
import { expect, test } from "vitest";
import { version } from "../package.json";
import "./ca-app";

test("shows the product name and the version", async () => {
  const element = document.createElement("ca-app");
  document.body.append(element);
  await element.updateComplete;

  const text = element.shadowRoot?.textContent;
  expect(text).toContain("Camera Assistant");
  expect(text).toContain(`Version ${version}`);
});
