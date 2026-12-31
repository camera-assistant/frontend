// @vitest-environment happy-dom
import type { Camera, RecordingMode } from "@camera-assistant/api";
import type { FakeServer } from "@camera-assistant/api/fake-server";
import { afterEach, beforeEach, expect, test, vi, type Mock } from "vitest";
import "./ca-recording-dialog";
import type { CaRecordingDialog } from "./ca-recording-dialog";
import { matterCamera, provideClient, rtspCamera } from "./test-client";

// Web Awesome's form elements need browser features that happy-dom does not have.
vi.mock(
  "@home-assistant/webawesome/dist/components/button/button.js",
  () => ({}),
);
vi.mock(
  "@home-assistant/webawesome/dist/components/dialog/dialog.js",
  () => ({}),
);
vi.mock("@home-assistant/webawesome/dist/components/input/input.js", () => {
  // As in Web Awesome, the attribute is the value until the user changes it.
  class TestInput extends HTMLElement {
    private _value?: string;
    get value() {
      return this._value ?? this.getAttribute("value");
    }
    set value(value: string | null) {
      this._value = value ?? "";
    }
  }
  customElements.define("wa-input", TestInput);
  return {};
});

const INVALID = "Enter a whole number of 0 or more.";
const HINT = "The clip starts this long before the event.";

const garden = rtspCamera({
  id: "garden",
  name: "Garden",
  streams: { main: "rtsp://192.0.2.24:554/", sub: "rtsp://192.0.2.25:554/" },
  recording: { mode: "events", streams: ["main", "sub"], pre_roll: 7 },
});

let server: FakeServer;
let dialog: CaRecordingDialog;
let closed: Mock<() => void>;

beforeEach(async () => {
  const { root, client, ...rest } = provideClient();
  server = rest.server;
  client.connect();
  await server.connection.greet();
  await server.connection.reply();
  dialog = document.createElement("ca-recording-dialog");
  dialog.camera = garden;
  root.append(dialog);
  closed = vi.fn();
  dialog.addEventListener("ca-close", closed);
});

afterEach(() => {
  document.body.replaceChildren();
});

test("shows how the camera records", async () => {
  await show(garden);

  expect(find("wa-dialog").getAttribute("label")).toBe("Recording");
  expect(find(".camera").textContent).toBe("Garden");
  expect(choices()).toEqual([
    "Continuous Records all the time.",
    "On events Records only when something happens.",
    "Off Records nothing.",
  ]);
  expect(chosen()).toBe("events");
  expect(seconds().value).toBe("7");
  expect(seconds().getAttribute("hint")).toBe(HINT);
  expect(buttons()).toEqual(["Cancel", "Save"]);
});

test("saves the changes and closes", async () => {
  await show(garden);
  await choose("continuous");
  seconds().value = " 12 ";
  expect(sent()).toEqual([]);

  await submit();
  expect(server.connection.requests.at(-1)).toMatchObject({
    command: "cameras/update",
  });
  expect(server.connection.requests.at(-1)?.args).toEqual({
    id: "garden",
    recording: { mode: "continuous", streams: ["main", "sub"], pre_roll: 12 },
  });
  expect(isOpen()).toBe(true);

  await server.connection.reply();
  expect(isOpen()).toBe(false);
  find("wa-dialog").dispatchEvent(new Event("wa-after-hide"));
  expect(closed).toHaveBeenCalledOnce();
});

test("sends nothing when the user cancels", async () => {
  await show(garden);
  await choose("off");
  find("wa-button").click();

  expect(isOpen()).toBe(false);
  expect(sent()).toEqual([]);
});

test("hides the seconds when recording is off, and leaves them as they were", async () => {
  await show(garden);
  expect(find(".seconds").hidden).toBe(false);
  seconds().value = "soon";
  await submit();
  expect(seconds().hasAttribute("custom-error")).toBe(true);

  await choose("off");
  expect(find(".seconds").hidden).toBe(true);
  expect(find("[role=alert]").textContent?.trim()).toBe("");

  await submit();
  expect(server.connection.requests.at(-1)?.args).toMatchObject({
    recording: { mode: "off", pre_roll: 7 },
  });
});

test.each<[Camera["source"], RecordingMode, boolean]>([
  ["rtsp", "events", true],
  ["rtsp", "continuous", false],
  ["rtsp", "off", false],
  ["matter", "events", false],
])(
  "for a camera of kind %s with %s, says that it reports no events: %s",
  async (source, mode, shown) => {
    await show(source === "rtsp" ? rtspCamera() : matterCamera());
    // Chosen by the user, after another mode.
    await choose(mode === "off" ? "events" : "off");
    await choose(mode);

    const status = find("[role=status]").textContent ?? "";
    expect(status.includes("An RTSP camera reports no events")).toBe(shown);
  },
);

test.each(["", "-1", "2.5", "1e1", "soon"])(
  "marks the number of seconds “%s” and sends nothing",
  async (value) => {
    await show(garden);
    seconds().value = value;
    await submit();

    expect(seconds().getAttribute("custom-error")).toBe(INVALID);
    expect(seconds().getAttribute("hint")).toBe(INVALID);
    expect(find("[role=alert]").textContent).toContain(INVALID);
    expect(isOpen()).toBe(true);
    expect(sent()).toEqual([]);

    seconds().value = "0";
    seconds().dispatchEvent(new Event("input", { bubbles: true }));
    await dialog.updateComplete;
    expect(seconds().hasAttribute("custom-error")).toBe(false);
    await submit();
    expect(sent()).toEqual(["cameras/update"]);
  },
);

test("shows a refusal and keeps what the user chose", async () => {
  await show(garden);
  await choose("continuous");
  seconds().value = "500";
  await submit();
  await server.connection.fail("invalid_request", "invalid configuration");
  await dialog.updateComplete;

  expect(find(".error").textContent).toBe(
    "The server refused this: invalid configuration",
  );
  expect(isOpen()).toBe(true);
  expect(chosen()).toBe("continuous");
  expect(seconds().value).toBe("500");

  await submit();
  expect(sent()).toEqual(["cameras/update", "cameras/update"]);
  expect(dialog.shadowRoot?.querySelector(".error")).toBeNull();
});

test("sends the changes once, also while the dialog closes", async () => {
  await show(garden);
  await submit();
  expect(find("[type=submit]").hasAttribute("loading")).toBe(true);

  await submit();
  await server.connection.reply();
  await submit();
  expect(sent()).toEqual(["cameras/update"]);
});

test("changes a camera of Home Assistant too", async () => {
  await show({ ...garden, owner: "home_assistant" });
  expect(buttons()).toEqual(["Cancel", "Save"]);

  await choose("off");
  await submit();
  expect(server.connection.requests.at(-1)?.args).toMatchObject({
    id: "garden",
    recording: { mode: "off" },
  });
});

async function show(camera: Camera): Promise<void> {
  dialog.camera = camera;
  await dialog.updateComplete;
  await vi.waitFor(() => expect(isOpen()).toBe(true));
}

function find(selector: string): HTMLElement {
  const element = dialog.shadowRoot?.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`There is no ${selector}`);
  return element;
}

function seconds() {
  return find("wa-input") as HTMLInputElement;
}

async function choose(mode: RecordingMode): Promise<void> {
  find(`[value=${mode}]`).click();
  await dialog.updateComplete;
}

async function submit(): Promise<void> {
  find("form").dispatchEvent(new Event("submit", { cancelable: true }));
  await dialog.updateComplete;
}

/** The commands after the login. */
function sent(): string[] {
  return server.connection.commands.slice(1);
}

function radios() {
  return [
    ...dialog.shadowRoot!.querySelectorAll<HTMLInputElement>("[type=radio]"),
  ];
}

function choices() {
  return radios().map((radio) =>
    radio.closest("label")?.textContent?.replace(/\s+/g, " ").trim(),
  );
}

function chosen() {
  return radios().find(({ checked }) => checked)?.value;
}

function buttons() {
  return [...dialog.shadowRoot!.querySelectorAll("wa-button")].map((button) =>
    button.textContent?.trim(),
  );
}

function isOpen(): boolean {
  return (find("wa-dialog") as HTMLDialogElement).open;
}
