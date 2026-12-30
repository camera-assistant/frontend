// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from "vitest";
import "./ca-sign-in";
import type { CaSignIn } from "./ca-sign-in";

// Web Awesome's form elements need browser features that happy-dom does not have.
vi.mock(
  "@home-assistant/webawesome/dist/components/button/button.js",
  () => ({}),
);
vi.mock(
  "@home-assistant/webawesome/dist/components/input/input.js",
  () => ({}),
);

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

test("sends the user name and password", async () => {
  const element = await open(404);
  const signIn = vi.fn();
  element.addEventListener("ca-sign-in", signIn);

  field(element, "username").value = "alex";
  field(element, "password").value = "correct horse";
  const form = element.shadowRoot?.querySelector("form");
  form?.dispatchEvent(new Event("submit", { cancelable: true }));

  expect(signIn).toHaveBeenCalledOnce();
  expect(signIn.mock.lastCall?.[0]).toMatchObject({
    detail: { username: "alex", password: "correct horse" },
  });
});

test("shows an error only after a refusal", async () => {
  const element = await open(404);
  expect(text(element)).not.toContain("Wrong user name or password.");

  element.refused = true;
  await element.updateComplete;
  expect(text(element)).toContain("Wrong user name or password.");
});

test("tells when a fault of the server stopped the sign-in", async () => {
  const element = await open(404);

  element.failed = true;
  await element.updateComplete;
  expect(text(element)).toContain("The server could not sign you in.");
});

test("offers to create the first user while there is none", async () => {
  const element = await open(200);

  expect(text(element)).toContain("Create the first user");
  expect(element.shadowRoot?.querySelector("form")).toBeNull();
  expect(
    element.shadowRoot?.querySelector("wa-button")?.getAttribute("href"),
  ).toBe("setup");
});

test.each([403, 404])(
  "shows the form when the server answers %i",
  async (status) => {
    const element = await open(status);
    expect(element.shadowRoot?.querySelector("form")).not.toBeNull();
  },
);

test("shows the form after the first user was created in another tab", async () => {
  const element = await open(200);

  stubSetup(404);
  document.dispatchEvent(new Event("visibilitychange"));
  await vi.waitFor(() =>
    expect(element.shadowRoot?.querySelector("form")).not.toBeNull(),
  );
});

async function open(setupStatus: number): Promise<CaSignIn> {
  stubSetup(setupStatus);
  const element = document.createElement("ca-sign-in");
  document.body.append(element);
  await vi.waitFor(() =>
    expect(element.shadowRoot?.querySelector("main")).not.toBeNull(),
  );
  return element;
}

function stubSetup(status: number): void {
  // Web Awesome's icons also use fetch().
  vi.stubGlobal("fetch", (url: URL | string) =>
    Promise.resolve(
      new Response("", {
        status: String(url) === `${document.baseURI}setup` ? status : 410,
      }),
    ),
  );
}

function field(element: CaSignIn, name: string) {
  const input = element.shadowRoot?.querySelector<HTMLInputElement>(
    `[name="${name}"]`,
  );
  if (!input) throw new Error(`There is no field ${name}`);
  return input;
}

function text(element: CaSignIn): string {
  return element.shadowRoot?.textContent ?? "";
}
