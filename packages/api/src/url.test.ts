import { afterEach, expect, test, vi } from "vitest";
import { webSocketUrl } from "./url";

afterEach(() => vi.unstubAllGlobals());

test.each([
  ["http://host/", "ws://host/ws"],
  ["http://host:8123/prefix/", "ws://host:8123/prefix/ws"],
  ["https://host/prefix/", "wss://host/prefix/ws"],
  ["https://host/prefix/index.html?page=1#top", "wss://host/prefix/ws"],
])("%s gives %s", (base, url) => {
  expect(webSocketUrl(base)).toBe(url);
});

test("defaults to the base URL of the page", () => {
  vi.stubGlobal("document", { baseURI: "https://host/prefix/" });
  expect(webSocketUrl()).toBe("wss://host/prefix/ws");
});
