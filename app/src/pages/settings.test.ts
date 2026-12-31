// @vitest-environment happy-dom
import type { Camera } from "@camera-assistant/api";
import type { FakeServer } from "@camera-assistant/api/fake-server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { matterCamera, provideClient, rtspCamera } from "../test-client";
import "./settings";
import type { CaPageSettings } from "./settings";

// Web Awesome's form elements need browser features that happy-dom does not have.
vi.mock(
  "@home-assistant/webawesome/dist/components/button/button.js",
  () => ({}),
);
vi.mock(
  "@home-assistant/webawesome/dist/components/dialog/dialog.js",
  () => ({}),
);
vi.mock(
  "@home-assistant/webawesome/dist/components/input/input.js",
  () => ({}),
);

const frontDoor = rtspCamera();
const garden = rtspCamera({
  id: "garden",
  name: "Garden",
  recording: { mode: "events", streams: ["main"], pre_roll: 5 },
});

let server: FakeServer;
let page: CaPageSettings;

beforeEach(async () => {
  vi.stubGlobal("fetch", () =>
    Promise.resolve(new Response("", { status: 410 })),
  );
  const { root, client, ...rest } = provideClient();
  server = rest.server;
  client.connect();
  await server.connection.greet();
  await server.connection.reply();
  page = document.createElement("ca-page-settings");
  root.append(page);
  await server.connection.reply();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

test("shows nothing until the server has sent the cameras", () => {
  expect(server.connection.commands.at(-1)).toBe("cameras/list");
  expect(page.shadowRoot?.childElementCount).toBe(0);
});

test("shows how each camera records", async () => {
  await answer([
    garden,
    matterCamera({
      recording: { mode: "events", streams: ["main"], pre_roll: 1 },
    }),
    rtspCamera({
      id: "garage",
      name: "Garage",
      recording: { mode: "off", streams: ["main"], pre_roll: 5 },
    }),
    frontDoor,
  ]);

  expect(find("h2")?.textContent).toBe("Recording");
  expect(rows()).toEqual([
    ["Driveway", "On events, starting 1 second before"],
    ["Front door", "Continuous"],
    ["Garage", "Off"],
    ["Garden", "On events, starting 5 seconds before"],
  ]);
  expect(find("ca-empty-state")).toBeNull();
});

test("opens the dialog for the camera of a row, and closes it", async () => {
  const address = location.href;
  await answer([frontDoor, garden]);
  expect(find("ca-recording-dialog")).toBeNull();

  page.shadowRoot?.querySelectorAll<HTMLElement>("li button")[1]?.click();
  await page.updateComplete;
  expect(find("ca-recording-dialog")).toMatchObject({ camera: garden });
  expect(location.href).toBe(address);

  find("ca-recording-dialog")?.dispatchEvent(new CustomEvent("ca-close"));
  await page.updateComplete;
  expect(find("ca-recording-dialog")).toBeNull();
});

test("shows the new value when a camera is changed", async () => {
  await answer([frontDoor]);
  await server.connection.sendEvent({
    event: "camera_updated",
    data: { id: "front-door" },
  });
  await answer([
    { ...frontDoor, recording: { ...frontDoor.recording, mode: "off" } },
  ]);

  expect(rows()).toEqual([["Front door", "Off"]]);
});

test("gives an open dialog the camera as it is now", async () => {
  await answer([garden]);
  find("li button")?.click();
  await page.updateComplete;

  const changed: Camera = {
    ...garden,
    recording: { ...garden.recording, streams: ["main", "sub"] },
  };
  await server.connection.sendEvent({
    event: "camera_updated",
    data: { id: "garden" },
  });
  await answer([changed]);

  expect(find("ca-recording-dialog")).toMatchObject({ camera: changed });
});

test("offers to try again when the server cannot send the cameras", async () => {
  await server.connection.fail("internal_error", "Registry unavailable");
  await page.updateComplete;
  expect(find("ca-empty-state")).toMatchObject({
    heading: "Cannot load the cameras",
    text: "The server refused this: Registry unavailable",
  });

  find("ca-empty-state wa-button")?.click();
  await answer([frontDoor]);
  expect(rows().length).toBe(1);
});

test("leads to the cameras when there are none", async () => {
  await answer([]);

  expect(find("ca-empty-state")).toMatchObject({ heading: "No cameras yet" });
  expect(find("ca-empty-state a")?.getAttribute("href")).toBe("cameras");
  expect(find(".card")).toBeNull();
});

/** Answers the command for the list. */
async function answer(cameras: Camera[]): Promise<void> {
  await server.connection.reply(cameras);
  await page.updateComplete;
}

function find(selector: string): HTMLElement | null | undefined {
  return page.shadowRoot?.querySelector<HTMLElement>(selector);
}

function rows() {
  return [...(page.shadowRoot?.querySelectorAll("li") ?? [])].map((row) =>
    [".name", ".details"].map((part) => row.querySelector(part)?.textContent),
  );
}
