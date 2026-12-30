// @vitest-environment happy-dom
import { FakeServer } from "@camera-assistant/api/fake-server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Session, type SessionState } from "./session";

const STORAGE_KEY = "camera-assistant.token:0123456789abcdef0123456789abcdef";
const credentials = { username: "alex", password: "correct horse" };
const token = { id: "7", token: "secret" };

let server: FakeServer;
let session: Session;
let states: SessionState[];

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  server = new FakeServer();
  session = new Session({ webSocket: server.WebSocket });
  states = [];
  session.onChange(() => states.push(session.state));
});

afterEach(() => {
  session.client.close();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("signs in with an empty login when there is nothing else", async () => {
  await connect();
  expect(lastRequest()).toMatchObject({ command: "auth/login", args: {} });

  await server.connection.reply();
  expect(session.state).toBe("connected");
  expect(session.canSignOut).toBe(false);
  expect(server.connection.commands).toEqual(["auth/login"]);
});

test("asks to sign in without an error when an empty login is refused", async () => {
  await refuseLogin();

  expect(session.state).toBe("signed_out");
  expect(session.passwordRefused).toBe(false);
  expect(session.signInFailed).toBe(false);
});

test("uses the stored token before an empty login", async () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(token));
  await connect();
  expect(lastRequest().args).toEqual({ token: "secret" });

  await server.connection.reply();
  expect(session.canSignOut).toBe(true);
  expect(server.connection.commands).toEqual(["auth/login"]);
});

test("keeps a token away from another server", async () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(token));
  session.client.connect();
  await server.connection.greet({ server_id: "another server" });

  expect(lastRequest().args).toEqual({});
});

test("forgets a refused token", async () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(token));
  await refuseLogin();

  expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  expect(session.state).toBe("signed_out");
  expect(session.passwordRefused).toBe(false);
});

test("keeps the token when a fault of the server stops the sign-in", async () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(token));
  await connect();
  await server.connection.fail("internal_error", "Service unavailable");

  expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "")).toEqual(token);
  expect(session.state).toBe("signed_out");
  expect(session.signInFailed).toBe(true);
});

test("uses the password once, then a token", async () => {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(
    "Mozilla/5.0 (X11; Linux x86_64; rv:142.0) Gecko/20100101 Firefox/142.0",
  );
  await signIn();
  expect(lastRequest()).toMatchObject({
    command: "auth/login",
    args: credentials,
  });

  await server.connection.reply();
  expect(session.state).toBe("connected");
  expect(session.canSignOut).toBe(true);
  expect(lastRequest()).toMatchObject({
    command: "auth/token_create",
    args: { name: "Web interface (Firefox)" },
  });

  await server.connection.reply(token);
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "")).toEqual(token);
  expect(JSON.stringify(localStorage)).not.toContain(credentials.password);

  await reconnect();
  expect(lastRequest().args).toEqual({ token: "secret" });
});

test("tells that the password was refused", async () => {
  await signIn();
  await server.connection.fail("unauthorized", "Authentication required");
  expect(session.state).toBe("signed_out");
  expect(session.passwordRefused).toBe(true);
  expect(localStorage.getItem(STORAGE_KEY)).toBeNull();

  session.signIn(credentials);
  expect(session.state).toBe("signing_in");
  expect(session.passwordRefused).toBe(false);
});

test("tells a fault of the server from a refused password", async () => {
  await signIn();
  await server.connection.fail("internal_error", "Service unavailable");
  expect(session.state).toBe("signed_out");
  expect(session.passwordRefused).toBe(false);
  expect(session.signInFailed).toBe(true);

  session.signIn(credentials);
  expect(session.signInFailed).toBe(false);
});

test("stays signed in when the server creates no token", async () => {
  await signIn();
  await server.connection.reply();
  await server.connection.fail("read_only", "Storage is read-only");

  expect(session.state).toBe("connected");
  expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
});

test("revokes and forgets the token when the user signs out", async () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(token));
  await connect();
  await server.connection.reply();

  const signedOut = session.signOut();
  await sent();
  expect(lastRequest()).toMatchObject({
    command: "auth/token_revoke",
    args: { id: "7" },
  });
  await server.connection.reply();
  await signedOut;

  expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  expect(session.state).toBe("signed_out");
  expect(session.client.state).toBe("disconnected");
});

test("revokes its own token and leaves the one another tab stored", async () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(token));
  await connect();
  await server.connection.reply();
  const other = { id: "8", token: "other" };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(other));

  const signedOut = session.signOut();
  await sent();
  expect(lastRequest().args).toEqual({ id: "7" });
  await server.connection.reply();
  await signedOut;

  expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "")).toEqual(other);
});

test("revokes a token that is still being created at sign-out", async () => {
  await signIn();
  await server.connection.reply();

  const signedOut = session.signOut();
  await sent();
  expect(lastRequest().command).toBe("auth/token_create");
  await server.connection.reply(token);
  expect(lastRequest()).toMatchObject({
    command: "auth/token_revoke",
    args: { id: "7" },
  });
  await server.connection.reply();
  await signedOut;

  expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  expect(session.state).toBe("signed_out");
});

test("signs in and out when the browser blocks its storage", async () => {
  const blocked = () => {
    throw new DOMException("The operation is insecure.", "SecurityError");
  };
  vi.stubGlobal("localStorage", {
    getItem: blocked,
    setItem: blocked,
    removeItem: blocked,
  });

  await signIn();
  await server.connection.reply();
  await server.connection.reply(token);
  expect(session.state).toBe("connected");

  const signedOut = session.signOut();
  await sent();
  expect(lastRequest().args).toEqual({ id: "7" });
  await server.connection.reply();
  await signedOut;
  expect(session.state).toBe("signed_out");
  expect(session.client.state).toBe("disconnected");
});

test.each([
  ["refuses", () => server.connection.fail("internal_error", "Failed")],
  ["closes the connection", () => Promise.resolve(server.connection.drop())],
])("signs out when the server %s on the revoke", async (_case, answer) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(token));
  await connect();
  await server.connection.reply();

  const signedOut = session.signOut();
  await sent();
  await answer();
  await signedOut;
  expect(session.state).toBe("signed_out");

  await vi.advanceTimersByTimeAsync(60_000);
  expect(session.state).toBe("signed_out");
  expect(server.connections).toHaveLength(1);
});

test("tells an unreachable server from a lost connection", async () => {
  session.client.connect();
  server.connection.drop();
  await vi.advanceTimersByTimeAsync(2000);
  server.connection.drop();
  await vi.advanceTimersByTimeAsync(4000);
  expect(new Set(states)).toEqual(new Set(["unreachable"]));

  await server.connection.greet();
  await server.connection.reply();
  expect(session.state).toBe("connected");

  states = [];
  await reconnect();
  expect(new Set(states)).toEqual(new Set(["reconnecting"]));
  await server.connection.reply();
  expect(session.state).toBe("connected");
});

test("reports that the versions do not match", async () => {
  session.client.connect();
  await server.connection.greet({ min_supported_schema_version: 2 });
  expect(session.state).toBe("incompatible");
});

async function connect(): Promise<void> {
  session.client.connect();
  await server.connection.greet();
}

async function refuseLogin(): Promise<void> {
  await connect();
  await server.connection.fail("unauthorized", "Authentication required");
}

async function signIn(): Promise<void> {
  await refuseLogin();
  session.signIn(credentials);
  await server.connection.greet();
}

async function reconnect(): Promise<void> {
  server.connection.drop();
  await vi.advanceTimersByTimeAsync(2000);
  await server.connection.greet();
}

// Waits until the session has sent what it can send now.
async function sent(): Promise<void> {
  await vi.advanceTimersByTimeAsync(0);
}

function lastRequest() {
  const request = server.connection.requests.at(-1);
  if (!request) throw new Error("The client has sent no request");
  return request;
}
