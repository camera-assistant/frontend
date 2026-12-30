// @vitest-environment happy-dom
import { FakeServer } from "@camera-assistant/api/fake-server";
import { ContextConsumer } from "@lit/context";
import { LitElement } from "lit";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import "./ca-app";
import type { CaApp } from "./ca-app";
import { clientContext } from "./client-context";
import { Session } from "./session";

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

let server: FakeServer;
let app: CaApp;

beforeEach(async () => {
  localStorage.clear();
  vi.stubGlobal("fetch", () =>
    Promise.resolve(new Response("", { status: 404 })),
  );
  server = new FakeServer();
  app = document.createElement("ca-app");
  app.session = new Session({ webSocket: server.WebSocket });
  document.body.append(app);
  await app.updateComplete;
});

afterEach(() => {
  app.remove();
  vi.unstubAllGlobals();
});

test("shows the pages once connected, and keeps them when the connection is lost", async () => {
  expect(content()?.querySelector("wa-spinner")).not.toBeNull();

  await server.connection.greet();
  await server.connection.reply();
  await app.updateComplete;
  const shell = content();
  expect(shell).toMatchObject({
    localName: "ca-shell",
    reconnecting: false,
    canSignOut: false,
  });

  server.connection.drop();
  await app.updateComplete;
  expect(content()).toBe(shell);
  expect(shell).toMatchObject({ reconnecting: true });
});

test("keeps the sign-in page while the server checks the password", async () => {
  await server.connection.greet();
  await server.connection.fail("unauthorized", "Authentication required");
  await app.updateComplete;
  const signIn = content();
  expect(signIn).toMatchObject({
    localName: "ca-sign-in",
    busy: false,
    refused: false,
  });

  const detail = { username: "alex", password: "wrong" };
  signIn?.dispatchEvent(new CustomEvent("ca-sign-in", { detail }));
  await app.updateComplete;
  expect(content()).toBe(signIn);
  expect(signIn).toMatchObject({ busy: true });

  await server.connection.greet();
  await server.connection.fail("unauthorized", "Authentication required");
  await app.updateComplete;
  expect(content()).toBe(signIn);
  expect(signIn).toMatchObject({ busy: false, refused: true });
});

test("tells the sign-in page about a fault of the server", async () => {
  await server.connection.greet();
  await server.connection.fail("internal_error", "Service unavailable");
  await app.updateComplete;
  expect(content()).toMatchObject({
    localName: "ca-sign-in",
    refused: false,
    failed: true,
  });
});

test("says that the server cannot be reached", async () => {
  server.connection.drop();
  await app.updateComplete;
  expect(message()).toBe("Cannot reach the server");
});

test.each([
  [
    "app",
    { min_supported_schema_version: 2, schema_version: 2 },
    "This page is too old for the server",
  ],
  [
    "server",
    { min_supported_schema_version: 0, schema_version: 0 },
    "The server is too old for this page",
  ],
])("says that the %s is too old", async (_side, versions, heading) => {
  await server.connection.greet(versions);
  await app.updateComplete;
  expect(message()).toBe(heading);
});

test("shares the client with the pages", async () => {
  class TestConsumer extends LitElement {
    readonly client = new ContextConsumer(this, { context: clientContext });
  }
  customElements.define("test-consumer", TestConsumer);
  const consumer = new TestConsumer();
  app.append(consumer);
  await consumer.updateComplete;

  expect(consumer.client.value).toBe(app.session.client);
});

function content() {
  return app.shadowRoot?.firstElementChild;
}

function message() {
  return content()?.querySelector("ca-empty-state")?.heading;
}
