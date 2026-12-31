// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import "./ca-shell";
import type { CaShell } from "./ca-shell";
import { provideClient } from "./test-client";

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

beforeEach(() => {
  vi.stubGlobal("fetch", () =>
    Promise.resolve(new Response("", { status: 410 })),
  );
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

test.each([
  ["/cameras", "ca-page-cameras", "Cameras"],
  ["/cameras/", "ca-page-cameras", "Cameras"],
  ["/cameras/front-door", "ca-page-camera", "Cameras"],
  ["/cameras/front-door/", "ca-page-camera", "Cameras"],
  ["/events", "ca-page-events", "Events"],
  ["/events/42", "ca-page-event", "Events"],
  ["/settings", "ca-page-settings", "Settings"],
  ["/settings/", "ca-page-settings", "Settings"],
  ["/status", "ca-page-health", "Health"],
])("%s shows %s and marks %s", async (path, page, tab) => {
  const shell = await open(path);

  expect(pageOf(shell)?.localName).toBe(page);
  expect(currentTabs(shell)).toEqual([tab, tab]);
});

test("the root goes to the cameras", async () => {
  const shell = await open("/");

  expect(location.pathname).toBe("/cameras");
  expect(pageOf(shell)?.localName).toBe("ca-page-cameras");
  expect(currentTabs(shell)).toEqual(["Cameras", "Cameras"]);
});

test("gives the page the id and keeps the query", async () => {
  const shell = await open("/cameras/front-door?t=2024-01-31T20:15:30Z");

  expect(pageOf(shell)).toMatchObject({ cameraId: "front-door" });
  expect(location.search).toBe("?t=2024-01-31T20:15:30Z");
});

test("gives another camera a page of its own", async () => {
  const shell = await open("/cameras/front-door");
  const first = pageOf(shell);

  history.replaceState(null, "", "/cameras/garden");
  window.dispatchEvent(new PopStateEvent("popstate"));
  await settle(shell);
  expect(pageOf(shell)).toMatchObject({ cameraId: "garden" });
  expect(pageOf(shell)).not.toBe(first);
});

test.each(["/unknown", "/camerasx", "/cameras/front-door/more"])(
  "%s shows that there is no such page",
  async (path) => {
    const shell = await open(path);

    expect(pageOf(shell)?.localName).toBe("ca-page-not-found");
    expect(currentTabs(shell).length).toBe(
      path.startsWith("/cameras/") ? 2 : 0,
    );
  },
);

test("follows a click on a tab", async () => {
  const shell = await open("/cameras");

  shell.shadowRoot?.querySelector<HTMLElement>('a[href="events"]')?.click();
  await settle(shell);
  expect(location.pathname).toBe("/events");
  expect(pageOf(shell)?.localName).toBe("ca-page-events");
  expect(currentTabs(shell)).toEqual(["Events", "Events"]);
});

test("shows the account button only when the user can sign out", async () => {
  const shell = await open("/cameras");
  expect(shell.shadowRoot?.querySelector("button")).toBeNull();

  shell.canSignOut = true;
  await shell.updateComplete;
  const signOut = vi.fn();
  shell.addEventListener("ca-sign-out", signOut);
  shell.shadowRoot?.querySelector<HTMLElement>(".menu button")?.click();
  expect(signOut).toHaveBeenCalledOnce();
});

async function open(path: string): Promise<CaShell> {
  history.replaceState(null, "", path);
  const shell = document.createElement("ca-shell");
  provideClient().root.append(shell);
  await settle(shell);
  return shell;
}

async function settle(shell: CaShell): Promise<void> {
  // The router looks up the page before it asks for a new render.
  await new Promise((resolve) => setTimeout(resolve));
  await shell.updateComplete;
}

function pageOf(shell: CaShell) {
  return shell.shadowRoot?.querySelector("main")?.firstElementChild;
}

function currentTabs(shell: CaShell) {
  return [
    ...(shell.shadowRoot?.querySelectorAll('[aria-current="page"]') ?? []),
  ].map((tab) => tab.textContent?.trim());
}
