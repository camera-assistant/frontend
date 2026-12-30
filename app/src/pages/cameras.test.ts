// @vitest-environment happy-dom
import type { Camera } from "@camera-assistant/api";
import type { FakeServer } from "@camera-assistant/api/fake-server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { matterCamera, provideClient, rtspCamera } from "../test-client";
import "./cameras";
import type { CaPageCameras } from "./cameras";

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
let page: CaPageCameras;

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", () =>
    Promise.resolve(new Response("", { status: 410 })),
  );
  const { root, client, ...rest } = provideClient();
  server = rest.server;
  client.connect();
  await server.connection.greet();
  await server.connection.reply();
  page = document.createElement("ca-page-cameras");
  root.append(page);
  await server.connection.reply();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test("shows nothing until the server has sent the cameras", async () => {
  expect(server.connection.commands.slice(1)).toEqual([
    "subscribe_events",
    "cameras/list",
  ]);
  expect(page.shadowRoot?.childElementCount).toBe(0);

  await answer([]);
  expect(heading()).toBe("No cameras yet");
  expect(find(".add")).not.toBeNull();
});

test("shows a row per camera, by name", async () => {
  await answer([
    garden,
    rtspCamera({
      id: "garage",
      name: "Garage",
      recording: { mode: "off", streams: ["main"], pre_roll: 0 },
    }),
    frontDoor,
    matterCamera(),
  ]);

  expect(rows()).toEqual([
    ["cameras/driveway", "Driveway", "Matter · On events"],
    ["cameras/front-door", "Front door", "RTSP · Continuous"],
    ["cameras/garage", "Garage", "RTSP · Off"],
    ["cameras/garden", "Garden", "RTSP · On events"],
  ]);
  expect(find("ca-empty-state")).toBeNull();
  expect(find(".add")).not.toBeNull();
});

test.each(["camera_added", "camera_updated", "camera_removed"] as const)(
  "fetches the cameras again on %s",
  async (event) => {
    await answer([frontDoor]);

    await server.connection.sendEvent({ event, data: { id: "garden" } });
    await answer([frontDoor, garden]);
    expect(rows().map(([, name]) => name)).toEqual(["Front door", "Garden"]);
  },
);

test("leaves the cameras as they are on another event", async () => {
  await answer([frontDoor]);

  const sent = server.connection.commands.length;
  await server.connection.sendEvent({ event: "health_changed", data: {} });
  expect(server.connection.commands.length).toBe(sent);
});

test("fetches the cameras again after a lost connection", async () => {
  await answer([frontDoor]);

  server.connection.drop();
  await page.updateComplete;
  expect(rows().length).toBe(1);

  vi.advanceTimersByTime(2000);
  await server.connection.greet();
  // The login and the subscription.
  await server.connection.reply();
  await server.connection.reply();
  await answer([frontDoor, garden]);
  expect(rows().length).toBe(2);
});

test("waits for the next connection when the first load is cut off", async () => {
  server.connection.drop();
  // Also lets the client reject the command.
  await vi.advanceTimersByTimeAsync(0);
  await page.updateComplete;
  expect(page.shadowRoot?.childElementCount).toBe(0);
});

test("offers to try again when the server cannot send the cameras", async () => {
  await server.connection.fail("internal_error", "Registry unavailable");
  await page.updateComplete;
  expect(heading()).toBe("Cannot load the cameras");
  expect(find("ca-empty-state")).toMatchObject({
    text: "The server refused this: Registry unavailable",
  });

  find("ca-empty-state wa-button")?.click();
  await answer([frontDoor]);
  expect(rows().length).toBe(1);
});

test("stops listening when it is removed", async () => {
  await answer([frontDoor]);
  page.remove();

  const sent = server.connection.commands.length;
  await server.connection.sendEvent({
    event: "camera_added",
    data: { id: "garden" },
  });
  expect(server.connection.commands.length).toBe(sent);
});

test("opens and closes the dialog to add a camera", async () => {
  await answer([]);
  expect(find("ca-camera-dialog")).toBeNull();

  find(".add")?.click();
  await page.updateComplete;
  expect(find("ca-camera-dialog")).toMatchObject({ camera: undefined });

  find("ca-camera-dialog")?.dispatchEvent(new CustomEvent("ca-close"));
  await page.updateComplete;
  expect(find("ca-camera-dialog")).toBeNull();
});

test("shows the camera of the address on top of the list, and goes back to the list", async () => {
  history.replaceState(null, "", "/cameras/garden?t=2024-01-31T20:15:30Z");
  const popstate = vi.fn();
  window.addEventListener("popstate", popstate, { once: true });
  page.cameraId = "garden";
  await answer([frontDoor, garden]);
  expect(find("ca-camera-dialog")).toMatchObject({ camera: garden });
  expect(rows().length).toBe(2);
  expect(location.search).toBe("?t=2024-01-31T20:15:30Z");

  find("ca-camera-dialog")?.dispatchEvent(new CustomEvent("ca-close"));
  expect(location.pathname + location.search).toBe("/cameras");
  expect(popstate).toHaveBeenCalledOnce();
});

test("says that a camera does not exist", async () => {
  page.cameraId = "unknown";
  await answer([frontDoor]);

  expect(heading()).toBe("Camera not found");
  expect(find("ca-empty-state a")?.getAttribute("href")).toBe("cameras");
  expect(find("ca-camera-dialog")).toBeNull();
});

/** Answers the command for the list. */
async function answer(cameras: Camera[]): Promise<void> {
  await server.connection.reply(cameras);
  await page.updateComplete;
}

function find(selector: string): HTMLElement | null | undefined {
  return page.shadowRoot?.querySelector<HTMLElement>(selector);
}

function heading(): string | undefined {
  return page.shadowRoot?.querySelector("ca-empty-state")?.heading;
}

function rows() {
  return [...(page.shadowRoot?.querySelectorAll("li a") ?? [])].map((row) => [
    row.getAttribute("href"),
    ...[".name", ".details"].map((part) =>
      row.querySelector(part)?.textContent?.replace(/\s+/g, " ").trim(),
    ),
  ]);
}
