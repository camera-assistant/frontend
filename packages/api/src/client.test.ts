import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  APIError,
  CameraAssistantClient,
  ConnectionError,
  SchemaVersionError,
  type Camera,
  type CameraEvent,
  type CameraInput,
  type ConnectionState,
  type LoginArgs,
} from ".";
import { FakeServer, serverInfo } from "./fake-server";

const input: CameraInput = {
  enabled: true,
  external_ids: {},
  name: "Front door",
  recording: { mode: "continuous", pre_roll: 0, streams: ["main"] },
  source: "rtsp",
  streams: { main: "rtsp://camera.example/main" },
};
const camera: Camera = { ...input, id: "1", owner: "local" };
const added: CameraEvent = { event: "camera_added", data: { id: "1" } };

let server: FakeServer;
let login: ReturnType<typeof vi.fn<() => LoginArgs | Promise<LoginArgs>>>;
let client: CameraAssistantClient;
let states: ConnectionState[];

beforeEach(() => {
  vi.useFakeTimers();
  server = new FakeServer();
  login = vi.fn(() => ({ token: "secret" }));
  client = new CameraAssistantClient({
    login,
    url: "ws://host/ws",
    webSocket: server.WebSocket,
  });
  states = [];
  client.onStateChange((state) => states.push(state));
});

afterEach(() => {
  client.close();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test("logs in after the greeting and sends a command", async () => {
  client.connect();
  expect(server.connection.url).toBe("ws://host/ws");
  expect(server.connection.requests).toEqual([]);

  await server.connection.greet();
  expect(client.serverInfo).toEqual(serverInfo);
  expect(server.connection.requests).toEqual([
    { message_id: "1", command: "auth/login", args: { token: "secret" } },
  ]);
  expect(client.state).toBe("connecting");

  await server.connection.reply();
  expect(states).toEqual(["connecting", "connected"]);

  const cameras = client.command("cameras/list");
  expect(server.connection.requests[1]).toEqual({
    message_id: "2",
    command: "cameras/list",
    args: {},
  });
  await server.connection.reply([camera]);
  await expect(cameras).resolves.toEqual([camera]);
});

test("sends the next command after the reply to the previous one", async () => {
  await connect();
  const first = client.command("cameras/get", { id: "1" });
  const second = client.command("cameras/remove", { id: "1" });
  expect(server.connection.commands).toEqual(["auth/login", "cameras/get"]);

  await server.connection.reply(camera);
  await expect(first).resolves.toEqual(camera);
  expect(server.connection.commands.at(-1)).toBe("cameras/remove");

  await server.connection.reply();
  await second;
});

test("an empty result arrives as undefined, an empty list stays a list", async () => {
  await connect();
  const removed = client.command("cameras/remove", { id: "1" });
  await server.connection.reply();
  await expect(removed).resolves.toBeUndefined();

  const cameras = client.command("cameras/list");
  await server.connection.reply([]);
  await expect(cameras).resolves.toEqual([]);
});

test("does not try again after a refused login", async () => {
  client.connect();
  await server.connection.greet();
  await server.connection.fail("unauthorized", "Authentication required");
  await vi.advanceTimersByTimeAsync(120_000);

  expect(states).toEqual(["connecting", "login_refused"]);
  expect(client.error).toBeInstanceOf(APIError);
  expect(client.error).toMatchObject({ errorCode: "unauthorized" });
  expect(server.connections).toHaveLength(1);
  expect(server.connection.closed).toBe(true);

  await connect();
  expect(client.state).toBe("connected");
  expect(client.error).toBeNull();
});

test("treats an error from the login function as a refused login", async () => {
  const error = new Error("No token stored");
  login.mockRejectedValue(error);
  client.connect();
  await server.connection.greet();
  await vi.advanceTimersByTimeAsync(120_000);

  expect(client.state).toBe("login_refused");
  expect(client.error).toBe(error);
  expect(server.connections).toHaveLength(1);
});

test("tries again when the connection closes during the login", async () => {
  client.connect();
  await server.connection.greet();
  server.connection.drop();
  await vi.advanceTimersByTimeAsync(2000);

  expect(states).toEqual(["connecting", "disconnected", "connecting"]);
  expect(server.connections).toHaveLength(2);
});

test("rejects with the error code and details of the server", async () => {
  await connect();
  const result = client.command("cameras/get", { id: "2" });
  const rejection = expect(result).rejects.toMatchObject({
    name: "APIError",
    errorCode: "not_found",
    details: "camera not found",
  });
  await server.connection.fail("not_found", "camera not found");
  await rejection;
  expect(client.state).toBe("connected");
});

test("delivers events and subscribes once", async () => {
  await connect();
  expect(server.connection.commands).not.toContain("subscribe_events");

  const first = vi.fn();
  const second = vi.fn();
  const remove = client.onCameraEvent(first);
  client.onCameraEvent(second);
  await server.connection.reply();
  await server.connection.sendEvent(added);
  remove();
  await server.connection.sendEvent({ ...added, event: "camera_removed" });

  expect(first.mock.calls).toEqual([[added]]);
  expect(second).toHaveBeenCalledTimes(2);
  expect(server.connection.commands).toEqual([
    "auth/login",
    "subscribe_events",
  ]);
});

test("subscribes before a command that is sent on connecting", async () => {
  client.onCameraEvent(vi.fn());
  client.onStateChange((state) => {
    if (state === "connected") void client.command("cameras/list");
  });
  await connect();
  await server.connection.reply();
  await server.connection.reply([]);

  expect(server.connection.commands).toEqual([
    "auth/login",
    "subscribe_events",
    "cameras/list",
  ]);
});

test("reconnects when the subscription is refused", async () => {
  client.onCameraEvent(vi.fn());
  await connect();
  await server.connection.fail("internal_error", "Registry unavailable");
  expect(client.state).toBe("disconnected");

  await vi.advanceTimersByTimeAsync(2000);
  expect(server.connections).toHaveLength(2);
});

test("logs in and subscribes again after a lost connection", async () => {
  const listener = vi.fn();
  client.onCameraEvent(listener);
  await connect();
  await server.connection.reply();

  server.connection.drop();
  expect(client.state).toBe("disconnected");
  await vi.advanceTimersByTimeAsync(2000);
  expect(server.connections).toHaveLength(2);
  await server.connection.greet();
  await server.connection.reply();
  await server.connection.reply();
  await server.connection.sendEvent(added);

  expect(client.state).toBe("connected");
  expect(login).toHaveBeenCalledTimes(2);
  expect(server.connection.commands).toEqual([
    "auth/login",
    "subscribe_events",
  ]);
  expect(listener).toHaveBeenCalledExactlyOnceWith(added);
});

test.each([
  { jitter: "least", random: 0, delays: [2, 4, 8, 16, 30, 30] },
  { jitter: "most", random: 1, delays: [1, 2, 4, 8, 15, 15] },
])(
  "waits longer after each failed attempt, with the $jitter jitter",
  async ({ random, delays }) => {
    vi.spyOn(Math, "random").mockReturnValue(random);
    client.connect();
    for (const [index, seconds] of delays.entries()) {
      server.connection.drop();
      await vi.advanceTimersByTimeAsync(seconds * 1000 - 1);
      expect(server.connections).toHaveLength(index + 1);
      await vi.advanceTimersByTimeAsync(1);
      expect(server.connections).toHaveLength(index + 2);
    }

    // A successful login starts the waits from the beginning.
    await server.connection.greet();
    await server.connection.reply();
    const count = server.connections.length;
    server.connection.drop();
    await vi.advanceTimersByTimeAsync(delays[0] * 1000);
    expect(server.connections).toHaveLength(count + 1);
  },
);

test("connects at once when asked while waiting to reconnect", async () => {
  await connect();
  server.connection.drop();
  client.connect();
  expect(server.connections).toHaveLength(2);

  await vi.advanceTimersByTimeAsync(120_000);
  expect(server.connections).toHaveLength(2);
});

test("rejects the commands without a reply when the connection closes", async () => {
  await connect();
  const sent = client.command("cameras/list");
  const waiting = client.command("logs/get");
  server.connection.drop();

  await expect(sent).rejects.toBeInstanceOf(ConnectionError);
  await expect(waiting).rejects.toBeInstanceOf(ConnectionError);
  await expect(client.command("logs/get")).rejects.toBeInstanceOf(
    ConnectionError,
  );

  await vi.advanceTimersByTimeAsync(2000);
  await server.connection.greet();
  await server.connection.reply();
  expect(server.connection.commands).toEqual(["auth/login"]);
});

test.each([
  {
    outdated: "client",
    info: { schema_version: 3, min_supported_schema_version: 2 },
  },
  {
    outdated: "server",
    info: { schema_version: 0, min_supported_schema_version: 0 },
  },
])(
  "refuses a server when the $outdated is too old",
  async ({ outdated, info }) => {
    client.connect();
    await server.connection.greet(info);
    await vi.advanceTimersByTimeAsync(120_000);

    expect(states).toEqual(["connecting", "incompatible"]);
    expect(client.error).toBeInstanceOf(SchemaVersionError);
    expect(client.error).toMatchObject({ outdated });
    expect(login).not.toHaveBeenCalled();
    expect(server.connections).toHaveLength(1);
    expect(server.connection.closed).toBe(true);
  },
);

test("accepts a newer server that still supports this client", async () => {
  client.connect();
  await server.connection.greet({ schema_version: 2 });
  await server.connection.reply();
  expect(client.state).toBe("connected");
});

test("close() rejects commands and stops for good", async () => {
  await connect();
  const pending = client.command("cameras/list");
  client.close();
  await expect(pending).rejects.toBeInstanceOf(ConnectionError);
  await vi.advanceTimersByTimeAsync(120_000);

  expect(client.state).toBe("disconnected");
  expect(server.connection.closed).toBe(true);
  expect(server.connections).toHaveLength(1);
});

test("close() stops a reconnect that is waiting", async () => {
  await connect();
  server.connection.drop();
  client.close();
  await vi.advanceTimersByTimeAsync(120_000);
  expect(server.connections).toHaveLength(1);
});

test("the command name selects the arguments and the result", async () => {
  // The client is not connected, so every command rejects; `npm run typecheck` checks the types.
  const results: Promise<unknown>[] = [
    client.command("cameras/list") satisfies Promise<Camera[]>,
    client.command("cameras/update", {
      id: "1",
      camera: input,
    }) satisfies Promise<Camera>,
    client.command("cameras/update", { id: "1", clear_credentials: "yes" }),
    // @ts-expect-error The id is missing.
    client.command("cameras/get"),
    // @ts-expect-error This command takes no arguments.
    client.command("cameras/list", { id: "1" }),
    // @ts-expect-error The property does not exist.
    client.command("cameras/remove", { id: "1", force: true }),
    // @ts-expect-error The client sends the login itself.
    client.command("auth/login", { token: "secret" }),
  ];
  for (const result of results) {
    await expect(result).rejects.toBeInstanceOf(ConnectionError);
  }
});

async function connect(): Promise<void> {
  client.connect();
  await server.connection.greet();
  await server.connection.reply();
}
