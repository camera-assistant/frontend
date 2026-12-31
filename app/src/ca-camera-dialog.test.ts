// @vitest-environment happy-dom
import type { Camera } from "@camera-assistant/api";
import type { FakeServer } from "@camera-assistant/api/fake-server";
import { afterEach, beforeEach, expect, test, vi, type Mock } from "vitest";
import "./ca-camera-dialog";
import type { CaCameraDialog } from "./ca-camera-dialog";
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

const MASKED = "rtsp://192.0.2.24:554/****";

let server: FakeServer;
let dialog: CaCameraDialog;
let closed: Mock<() => void>;
let removed: Mock<() => void>;

beforeEach(async () => {
  const { root, client, ...rest } = provideClient();
  server = rest.server;
  client.connect();
  await server.connection.greet();
  await server.connection.reply();
  dialog = document.createElement("ca-camera-dialog");
  root.append(dialog);
  closed = vi.fn();
  dialog.addEventListener("ca-close", closed);
  removed = vi.fn();
  dialog.addEventListener("ca-removed", removed);
});

afterEach(() => {
  document.body.replaceChildren();
});

test("adds a camera", async () => {
  await show();
  expect(title()).toBe("Add an RTSP camera");
  expect(buttons()).toEqual(["Cancel", "Add"]);
  fill({
    name: " Driveway ",
    main: " rtsp://192.0.2.24:554/stream1 ",
    sub: "rtsps://192.0.2.24:322/stream2",
    username: "viewer",
    password: " secret ",
  });
  await submit();

  expect(request()).toMatchObject({
    command: "cameras/add",
    args: {
      camera: {
        name: "Driveway",
        source: "rtsp",
        streams: {
          main: "rtsp://192.0.2.24:554/stream1",
          sub: "rtsps://192.0.2.24:322/stream2",
        },
        recording: { mode: "continuous", streams: ["main"], pre_roll: 5 },
        enabled: true,
        external_ids: {},
      },
      credentials: { username: "viewer", password: " secret " },
    },
  });

  await reply(rtspCamera());
  expect(isOpen()).toBe(false);
  find("wa-dialog").dispatchEvent(new Event("wa-after-hide"));
  expect(closed).toHaveBeenCalledOnce();
});

test("sends no substream and no credentials when they are empty", async () => {
  await show();
  fill({ name: "Driveway", main: "rtsp://192.0.2.24/stream1" });
  await submit();

  const { args } = request();
  expect(args).toMatchObject({ camera: { streams: { sub: null } } });
  expect(args).not.toHaveProperty("credentials");
});

test("accepts a user name without a password for a new camera", async () => {
  await show();
  fill({ name: "Driveway", main: "rtsp://192.0.2.24/", username: "viewer" });
  await submit();

  expect(request().args).toMatchObject({
    credentials: { username: "viewer", password: "" },
  });
});

test("shows what is missing next to the field, until it is filled in", async () => {
  await show();
  fill({ name: "  ", password: "secret" });
  await submit();
  expect(errors()).toEqual({
    name: "Enter a name.",
    main: "Enter the address of the main stream.",
    username: "Enter the user name too.",
  });
  expect(find("[role=alert]").textContent).toContain("Enter a name.");
  expect(sent()).toEqual([]);

  fill({ name: "Driveway" });
  find("form").dispatchEvent(new Event("input"));
  await dialog.updateComplete;
  expect(Object.keys(errors())).toEqual(["main", "username"]);
});

test.each(["192.0.2.24/stream1", "http://192.0.2.24/", "rtsp://"])(
  "does not accept the address %s",
  async (address) => {
    await show();
    fill({ name: "Driveway", main: address, sub: address });
    await submit();

    const message = "Enter an address that starts with rtsp:// or rtsps://.";
    expect(errors()).toEqual({ main: message, sub: message });
    expect(sent()).toEqual([]);
  },
);

test("shows a refusal and keeps what the user typed", async () => {
  await show();
  fill({ name: "Driveway", main: "rtsp://192.0.2.24/stream1" });
  await submit();
  await server.connection.fail("invalid_request", "invalid configuration");
  await dialog.updateComplete;

  expect(find(".error").textContent).toBe(
    "The server refused this: invalid configuration",
  );
  expect(isOpen()).toBe(true);
  expect(field("name").value).toBe("Driveway");
  expect(field("main").value).toBe("rtsp://192.0.2.24/stream1");

  await submit();
  expect(sent()).toEqual(["cameras/add", "cameras/add"]);
  expect(dialog.shadowRoot?.querySelector(".error")).toBeNull();
});

test("says that the result is unknown when the connection is lost", async () => {
  await show();
  fill({ name: "Driveway", main: "rtsp://192.0.2.24/stream1" });
  await submit();
  server.connection.drop();

  await vi.waitFor(() =>
    expect(find(".error").textContent).toContain(
      "The connection to the server was lost.",
    ),
  );
  expect(isOpen()).toBe(true);
});

test("sends a camera once, also while the dialog closes", async () => {
  await show();
  fill({ name: "Driveway", main: "rtsp://192.0.2.24/stream1" });
  await submit();
  expect(find("[type=submit]").hasAttribute("loading")).toBe(true);

  await submit();
  await reply(rtspCamera());
  await submit();
  expect(sent()).toEqual(["cameras/add"]);
});

test("sends the parts back that the form does not show", async () => {
  const camera = rtspCamera({
    enabled: false,
    external_ids: { device: "42" },
    recording: { mode: "events", streams: ["main", "sub"], pre_roll: 7 },
    streams: { main: "rtsp://192.0.2.24:554/", sub: "rtsp://192.0.2.25:554/" },
  });
  await show(camera);
  expect(title()).toBe("Edit camera");
  expect(buttons()).toEqual([
    "Remove saved user name and password",
    "Remove camera",
    "Cancel",
    "Save",
  ]);
  expect(field("name").value).toBe("Front door");
  fill({ name: "Porch" });
  await submit();

  const { command, args } = request();
  expect(command).toBe("cameras/update");
  expect(args).toEqual({
    id: "front-door",
    camera: {
      name: "Porch",
      source: "rtsp",
      streams: camera.streams,
      enabled: false,
      external_ids: { device: "42" },
      recording: camera.recording,
    },
  });
});

test("no longer records a substream that is removed", async () => {
  await show(
    rtspCamera({
      recording: { mode: "events", streams: ["main", "sub"], pre_roll: 7 },
      streams: {
        main: "rtsp://192.0.2.24:554/",
        sub: "rtsp://192.0.2.25:554/",
      },
    }),
  );
  fill({ sub: "" });
  await submit();

  expect(request().args).toMatchObject({
    camera: {
      streams: { sub: null },
      recording: { mode: "events", streams: ["main"], pre_roll: 7 },
    },
  });
});

test("never sends an address back that the server has masked", async () => {
  await show(rtspCamera({ streams: { main: MASKED, sub: `${MASKED}?****` } }));
  const message =
    "The server hides part of the saved address. Enter the full address to save.";
  expect(field("main").getAttribute("hint")).toBe(message);

  await submit();
  expect(errors()).toEqual({ main: message, sub: message });
  expect(sent()).toEqual([]);

  fill({ main: "rtsp://192.0.2.24:554/stream1", sub: "" });
  await submit();
  expect(request().args).toMatchObject({
    camera: { streams: { main: "rtsp://192.0.2.24:554/stream1", sub: null } },
  });
});

test("replaces the saved password only together with the user name", async () => {
  await show(rtspCamera());
  const hint = "Leave empty to keep the saved one.";
  expect(field("password").getAttribute("hint")).toBe(hint);
  expect(field("password").value).toBeFalsy();

  fill({ username: "viewer" });
  await submit();
  expect(errors()).toEqual({ password: "Enter the password too." });
  expect(sent()).toEqual([]);

  fill({ password: "secret" });
  await submit();
  expect(request().args).toMatchObject({
    credentials: { username: "viewer", password: "secret" },
  });
});

test("removes the saved user name and password after a question", async () => {
  await show(rtspCamera());
  fill({ name: "Porch" });
  await click(".forget");
  expect(find(".question").textContent).toContain("Front door");
  expect(sent()).toEqual([]);

  await click(".confirm");
  expect(request()).toMatchObject({
    command: "cameras/update",
    args: { id: "front-door", clear_credentials: "yes" },
  });

  await reply();
  expect(find("[role=status]").textContent).toContain(
    "The saved user name and password are removed.",
  );
  expect(field("name").value).toBe("Porch");
  await submit();
  expect(sent().length).toBe(2);
});

test("accepts a user name without a password once the saved ones are removed", async () => {
  await show(rtspCamera());
  await click(".forget");
  await click(".confirm");
  await reply();
  fill({ username: "viewer" });
  await submit();

  expect(errors()).toEqual({});
  expect(request().args).toMatchObject({
    credentials: { username: "viewer", password: "" },
  });
});

test("removes a camera after a question that names it", async () => {
  await show(rtspCamera());
  await click(".remove");
  expect(title()).toBe("Remove camera");
  expect(find(".question").textContent).toContain("Remove Front door?");
  expect(find("form").hasAttribute("hidden")).toBe(true);
  expect(sent()).toEqual([]);

  await click(".confirm");
  expect(request()).toMatchObject({
    command: "cameras/remove",
    args: { id: "front-door" },
  });
  expect(closed).not.toHaveBeenCalled();
  expect(removed).not.toHaveBeenCalled();
  await reply();
  expect(removed).toHaveBeenCalledOnce();
  expect(closed).toHaveBeenCalledOnce();
});

test("closes nothing when a removal ends after the dialog left the page", async () => {
  await show(rtspCamera());
  await click(".remove");
  await click(".confirm");
  dialog.remove();
  await reply();

  expect(sent()).toEqual(["cameras/remove"]);
  expect(removed).toHaveBeenCalledOnce();
  expect(closed).not.toHaveBeenCalled();
});

test("goes back to the form when the user does not remove the camera", async () => {
  await show(rtspCamera());
  await click(".remove");
  await click(".actions wa-button");

  expect(title()).toBe("Edit camera");
  expect(find("form").hasAttribute("hidden")).toBe(false);
  expect(sent()).toEqual([]);
});

test("changes only the name of a Matter camera", async () => {
  const { id, owner, ...camera } = matterCamera();
  await show({ id, owner, ...camera });
  expect(names()).toEqual(["name", null]);
  fill({ name: "Gate" });
  await submit();

  expect(request().args).toEqual({ id, camera: { ...camera, name: "Gate" } });
});

test("only shows a camera of Home Assistant", async () => {
  await show(
    rtspCamera({ owner: "home_assistant", streams: { main: MASKED } }),
  );

  expect(names()).toEqual(["name", "main"]);
  expect(field("name").hasAttribute("readonly")).toBe(true);
  expect(field("main").hasAttribute("readonly")).toBe(true);
  expect(find("form").textContent).toContain("comes from Home Assistant");
  expect(buttons()).toEqual(["Close"]);
});

async function show(camera?: Camera): Promise<void> {
  dialog.camera = camera;
  await dialog.updateComplete;
  await vi.waitFor(() => expect(isOpen()).toBe(true));
}

function find(selector: string): HTMLElement {
  const element = dialog.shadowRoot?.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`There is no ${selector}`);
  return element;
}

function field(name: string) {
  return find(`[name="${name}"]`) as HTMLInputElement;
}

function fill(values: Record<string, string>): void {
  for (const [name, value] of Object.entries(values)) field(name).value = value;
}

async function submit(): Promise<void> {
  find("form").dispatchEvent(new Event("submit", { cancelable: true }));
  await dialog.updateComplete;
}

async function click(selector: string): Promise<void> {
  find(selector).click();
  await dialog.updateComplete;
}

async function reply(camera?: Camera): Promise<void> {
  await server.connection.reply(camera);
  await dialog.updateComplete;
}

/** The commands after the login. */
function sent(): string[] {
  return server.connection.commands.slice(1);
}

function request() {
  return server.connection.requests.at(-1)!;
}

/** The message at each field that has one. */
function errors(): Record<string, string> {
  const inputs = dialog.shadowRoot!.querySelectorAll("wa-input[custom-error]");
  return Object.fromEntries(
    [...inputs].map((input): [string, string] => [
      input.getAttribute("name")!,
      input.getAttribute("hint")!,
    ]),
  );
}

function names() {
  return [...dialog.shadowRoot!.querySelectorAll("wa-input")].map((input) =>
    input.getAttribute("name"),
  );
}

function buttons() {
  return [...dialog.shadowRoot!.querySelectorAll("wa-button")].map((button) =>
    button.textContent?.trim(),
  );
}

function title(): string | null {
  return find("wa-dialog").getAttribute("label");
}

function isOpen(): boolean {
  return (find("wa-dialog") as HTMLDialogElement).open;
}
