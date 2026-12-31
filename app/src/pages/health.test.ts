// @vitest-environment happy-dom
import type { HealthItem } from "@camera-assistant/api";
import type { FakeServer } from "@camera-assistant/api/fake-server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { formatDuration } from "../datetime";
import { provideClient } from "../test-client";
import "./health";
import type { CaPageHealth } from "./health";

// Web Awesome's button needs browser features that happy-dom does not have.
vi.mock(
  "@home-assistant/webawesome/dist/components/button/button.js",
  () => ({}),
);

const main: HealthItem = {
  key: "process.main",
  state: "ok",
  message: "The main process runs",
  numbers: { pid: 7, uptime_seconds: 273_900 },
};
// Another process, with an uptime that must not be taken for the server's.
const core: HealthItem = {
  key: "process.core",
  state: "ok",
  message: "The core process runs",
  numbers: { pid: 8, uptime_seconds: 60 },
};
const sandbox: HealthItem = {
  key: "sandbox.worker.landlock",
  state: "warning",
  message: "The kernel has no Landlock",
};
const worker: HealthItem = {
  key: "process.worker.front-door",
  state: "error",
  message: "The worker does not start",
};

let server: FakeServer;
let page: CaPageHealth;

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", () =>
    Promise.resolve(new Response("", { status: 410 })),
  );
  const { root, client, ...rest } = provideClient();
  server = rest.server;
  client.connect();
  await server.connection.greet({ server_version: "4.5.6" });
  await server.connection.reply();
  page = document.createElement("ca-page-health");
  root.append(page);
  await server.connection.reply();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test("shows nothing until the server has sent the items", async () => {
  expect(server.connection.commands.slice(1)).toEqual([
    "subscribe_events",
    "health/get",
  ]);
  expect(page.shadowRoot?.childElementCount).toBe(0);

  await answer([main]);
  expect(summary()).toEqual(["ok", "Everything works"]);
});

test("says that everything works, without a list", async () => {
  await answer([core, main]);

  expect(summary()).toEqual(["ok", "Everything works"]);
  // A screen reader hears when the summary changes.
  expect(page.shadowRoot?.querySelector(".summary")?.getAttribute("role")).toBe(
    "status",
  );
  expect(page.shadowRoot?.querySelector("ul")).toBeNull();
  expect(page.shadowRoot?.textContent).not.toContain(main.message);
});

test("lists a warning", async () => {
  await answer([main, sandbox]);

  expect(summary()).toEqual(["warning", "Something needs attention"]);
  expect(problems()).toEqual([["warning", sandbox.message]]);
});

test("lists errors before warnings, each in the server's order", async () => {
  await answer([
    sandbox,
    main,
    worker,
    { key: "storage.disk", state: "warning", message: "Almost full" },
    { key: "camera.garden", state: "error", message: "Camera is offline" },
  ]);

  expect(summary()).toEqual(["error", "Something is wrong"]);
  expect(problems()).toEqual([
    ["error", worker.message],
    ["error", "Camera is offline"],
    ["warning", sandbox.message],
    ["warning", "Almost full"],
  ]);
});

test("shows the version and the uptime of the server", async () => {
  await answer([core, main]);

  expect(facts()).toEqual([
    ["Version", "4.5.6"],
    ["Running for", formatDuration(273_900)],
  ]);
});

test.each([
  ["the main process", [core]],
  ["its numbers", [core, { ...main, numbers: undefined }]],
  ["its uptime", [core, { ...main, numbers: { pid: 7 } }]],
])("leaves the uptime out without %s", async (_, items) => {
  await answer(items);

  expect(facts()).toEqual([["Version", "4.5.6"]]);
});

test("fetches the items again on health_changed", async () => {
  await answer([main]);

  await server.connection.sendEvent({ event: "health_changed", data: {} });
  await answer([main, worker]);
  expect(summary()).toEqual(["error", "Something is wrong"]);
  expect(problems()).toEqual([["error", worker.message]]);
});

test("leaves the items as they are on another event", async () => {
  await answer([main]);

  const sent = server.connection.commands.length;
  await server.connection.sendEvent({
    event: "camera_added",
    data: { id: "garden" },
  });
  expect(server.connection.commands.length).toBe(sent);
});

test("fetches the items again after a lost connection", async () => {
  await answer([main]);

  server.connection.drop();
  await page.updateComplete;
  expect(summary()).toEqual(["ok", "Everything works"]);

  vi.advanceTimersByTime(2000);
  await server.connection.greet({ server_version: "4.6.0" });
  // The login and the subscription.
  await server.connection.reply();
  await server.connection.reply();
  await answer([main, sandbox]);
  expect(summary()).toEqual(["warning", "Something needs attention"]);
  expect(facts()[0]).toEqual(["Version", "4.6.0"]);
});

test("offers to try again when the server cannot send the items", async () => {
  await server.connection.fail("internal_error", "Health unavailable");
  await page.updateComplete;
  expect(page.shadowRoot?.querySelector("ca-empty-state")).toMatchObject({
    heading: "Cannot load the health information",
    text: "The server refused this: Health unavailable",
  });

  page.shadowRoot
    ?.querySelector<HTMLElement>("ca-empty-state wa-button")
    ?.click();
  await answer([main]);
  expect(page.shadowRoot?.querySelector("ca-empty-state")).toBeNull();
  expect(summary()).toEqual(["ok", "Everything works"]);
});

test("shows the failure in place of older items, until the next answer", async () => {
  await answer([main, sandbox]);

  await server.connection.sendEvent({ event: "health_changed", data: {} });
  await server.connection.fail("internal_error", "Health unavailable");
  await page.updateComplete;
  expect(page.shadowRoot?.querySelector("ca-empty-state")).toMatchObject({
    heading: "Cannot load the health information",
  });
  expect(page.shadowRoot?.querySelector(".summary")).toBeNull();

  await server.connection.sendEvent({ event: "health_changed", data: {} });
  await answer([main]);
  expect(page.shadowRoot?.querySelector("ca-empty-state")).toBeNull();
  expect(summary()).toEqual(["ok", "Everything works"]);
});

test("names the state of a problem for a screen reader", async () => {
  await answer([sandbox, worker]);

  expect(
    [...(page.shadowRoot?.querySelectorAll("li wa-icon") ?? [])].map((icon) =>
      icon.getAttribute("label"),
    ),
  ).toEqual(["Error", "Warning"]);
  expect(
    page.shadowRoot?.querySelector(".summary wa-icon")?.hasAttribute("label"),
  ).toBe(false);
});

test("stops listening when it is removed", async () => {
  await answer([main]);
  page.remove();

  const sent = server.connection.commands.length;
  await server.connection.sendEvent({ event: "health_changed", data: {} });
  expect(server.connection.commands.length).toBe(sent);
});

test("shows nothing while the server has no sample yet", async () => {
  await answer([]);
  expect(page.shadowRoot?.childElementCount).toBe(0);

  await server.connection.sendEvent({ event: "health_changed", data: {} });
  await answer([main]);
  expect(summary()).toEqual(["ok", "Everything works"]);
});

test("fetches once more after the fetch under way, whatever changes meanwhile", async () => {
  await answer([main]);
  const sent = server.connection.commands.length;

  for (let change = 0; change < 3; change++) {
    await server.connection.sendEvent({ event: "health_changed", data: {} });
  }
  await answer([main]);
  await answer([main, worker]);
  expect(server.connection.commands.length).toBe(sent + 2);
  expect(summary()).toEqual(["error", "Something is wrong"]);
});

test("fetches nothing more once it is removed", async () => {
  await answer([main]);

  await server.connection.sendEvent({ event: "health_changed", data: {} });
  await server.connection.sendEvent({ event: "health_changed", data: {} });
  const sent = server.connection.commands.length;
  page.remove();
  await server.connection.reply([main]);
  expect(server.connection.commands.length).toBe(sent);
});

/** Answers the command for the items. */
async function answer(items: HealthItem[]): Promise<void> {
  await server.connection.reply(items);
  await page.updateComplete;
}

/** The state that the icon shows, and the text. */
function iconAndText(element: Element | null | undefined) {
  return [
    element?.querySelector("wa-icon")?.className,
    element?.textContent?.trim(),
  ];
}

function summary() {
  return iconAndText(page.shadowRoot?.querySelector(".summary"));
}

function problems() {
  return [...(page.shadowRoot?.querySelectorAll("li") ?? [])].map(iconAndText);
}

function facts() {
  return [...(page.shadowRoot?.querySelectorAll("dt") ?? [])].map((term) => [
    term.textContent,
    term.nextElementSibling?.textContent,
  ]);
}
