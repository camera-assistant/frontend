// @vitest-environment happy-dom
import type { Camera } from "@camera-assistant/api";
import type { FakeServer } from "@camera-assistant/api/fake-server";
import { afterEach, beforeEach, expect, test, vi, type Mock } from "vitest";
import { matterCamera, provideClient, rtspCamera } from "../test-client";
import "./camera";
import type { CaPageCamera } from "./camera";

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
let page: CaPageCamera;
let popstate: Mock<() => void>;

beforeEach(async () => {
  vi.stubGlobal("fetch", () =>
    Promise.resolve(new Response("", { status: 410 })),
  );
  history.replaceState(null, "", "/cameras/garden?t=2024-01-31T20:15:30Z");
  popstate = vi.fn();
  window.addEventListener("popstate", popstate);
  const { root, client, ...rest } = provideClient();
  server = rest.server;
  client.connect();
  await server.connection.greet();
  await server.connection.reply();
  page = document.createElement("ca-page-camera");
  page.cameraId = "garden";
  root.append(page);
  await server.connection.reply();
});

afterEach(() => {
  window.removeEventListener("popstate", popstate);
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

test("shows nothing until the server has sent the cameras", () => {
  expect(server.connection.commands.at(-1)).toBe("cameras/list");
  expect(page.shadowRoot?.childElementCount).toBe(0);
});

test("shows the name and the kind of the camera, and leads back to the list", async () => {
  await answer([frontDoor, garden]);

  expect(find("h1")?.textContent).toBe("Garden");
  expect(find("header .details")?.textContent).toBe("RTSP");
  expect(find(".back")?.getAttribute("href")).toBe("cameras");
  expect(find(".back")?.getAttribute("aria-label")).toBe("Go to Cameras");
  expect(find(".edit")?.textContent?.trim()).toBe("Edit");
  expect(find("ca-empty-state")).toBeNull();
});

test("names the kind of a Matter camera", async () => {
  await answer([matterCamera({ id: "garden" })]);

  expect(find("header .details")?.textContent).toBe("Matter");
});

const { recording } = garden;
test.each<[string, Partial<typeof garden>, string, string]>([
  [
    "records all the time",
    { recording: { ...recording, mode: "continuous" } },
    "Recording",
    "Continuous",
  ],
  [
    "records on events",
    {},
    "Recording",
    "On events, starting 5 seconds before",
  ],
  [
    "does not record",
    { recording: { ...recording, mode: "off" } },
    "Recording is off",
    "Nothing of this camera is saved",
  ],
  [
    "is disabled",
    { enabled: false },
    "Not recording",
    "The camera is disabled",
  ],
  [
    "is disabled and does not record",
    { enabled: false, recording: { ...recording, mode: "off" } },
    "Recording is off",
    "Nothing of this camera is saved",
  ],
])("the row of a camera that %s", async (_, changes, title, details) => {
  await answer([frontDoor, { ...garden, ...changes }]);

  expect(row()).toEqual([title, details]);
});

test.each([
  [".edit", "ca-camera-dialog"],
  [".row", "ca-recording-dialog"],
])("%s opens %s on this page, and closes it", async (button, dialog) => {
  const address = location.href;
  await answer([frontDoor, garden]);
  expect(dialogs()).toEqual([]);

  await click(button);
  expect(dialogs()).toEqual([dialog]);
  expect(find(dialog)).toMatchObject({ camera: garden });

  find(dialog)?.dispatchEvent(new CustomEvent("ca-close"));
  await page.updateComplete;
  expect(dialogs()).toEqual([]);
  expect(location.href).toBe(address);
  expect(popstate).not.toHaveBeenCalled();
});

test.each([
  [".edit", "ca-camera-dialog"],
  [".row", "ca-recording-dialog"],
])(
  "after a change, the page and the dialog of %s have the camera as it is now",
  async (button, dialog) => {
    await answer([garden]);
    await click(button);

    const changed: Camera = {
      ...garden,
      name: "Back garden",
      recording: { ...recording, pre_roll: 1 },
    };
    await server.connection.sendEvent({
      event: "camera_updated",
      data: { id: "garden" },
    });
    await answer([changed]);

    expect(find(dialog)).toMatchObject({ camera: changed });
    expect(find("h1")?.textContent).toBe("Back garden");
    expect(row()).toEqual(["Recording", "On events, starting 1 second before"]);
  },
);

test("goes to the list when the camera is removed in the dialog", async () => {
  await answer([garden]);
  await click(".edit");

  find("ca-camera-dialog")?.dispatchEvent(new CustomEvent("ca-removed"));
  expect(location.pathname + location.search).toBe("/cameras");
  expect(popstate).toHaveBeenCalledOnce();
});

test("stays on another page when the removal ends after the user left", async () => {
  await answer([garden]);
  await click(".edit");
  const dialog = find("ca-camera-dialog");
  page.remove();
  history.replaceState(null, "", "/events");

  dialog?.dispatchEvent(new CustomEvent("ca-removed"));
  expect(location.pathname).toBe("/events");
  expect(popstate).not.toHaveBeenCalled();
});

test("says that a camera does not exist", async () => {
  await answer([frontDoor]);

  expect(find("ca-empty-state")).toMatchObject({
    heading: "Camera not found",
    text: "There is no camera at this address.",
  });
  expect(find("ca-empty-state a")?.getAttribute("href")).toBe("cameras");
  expect(find("header")).toBeNull();
  expect(find(".card")).toBeNull();
});

test("offers to try again when the server cannot send the cameras", async () => {
  await server.connection.fail("internal_error", "Registry unavailable");
  await page.updateComplete;
  expect(find("ca-empty-state")).toMatchObject({
    heading: "Cannot load the cameras",
    text: "The server refused this: Registry unavailable",
  });

  await click("ca-empty-state wa-button");
  await answer([garden]);
  expect(find("h1")?.textContent).toBe("Garden");
});

/** Answers the command for the list. */
async function answer(cameras: Camera[]): Promise<void> {
  await server.connection.reply(cameras);
  await page.updateComplete;
}

async function click(selector: string): Promise<void> {
  find(selector)?.click();
  await page.updateComplete;
}

function find(selector: string): HTMLElement | null | undefined {
  return page.shadowRoot?.querySelector<HTMLElement>(selector);
}

function row() {
  return [".name", ".details"].map((part) => find(`.row ${part}`)?.textContent);
}

function dialogs() {
  return [
    ...(page.shadowRoot?.querySelectorAll(
      "ca-camera-dialog, ca-recording-dialog",
    ) ?? []),
  ].map(({ localName }) => localName);
}
