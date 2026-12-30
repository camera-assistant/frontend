import { CameraAssistantClient, type Camera } from "@camera-assistant/api";
import { FakeServer } from "@camera-assistant/api/fake-server";
import { ContextProvider } from "@lit/context";
import { clientContext } from "./client-context";

export type RTSPCamera = Extract<Camera, { source: "rtsp" }>;
export type MatterCamera = Extract<Camera, { source: "matter" }>;

/**
 * Returns a client that is not connected yet, the server it talks to, and an element in the page
 * that provides the client to everything the test puts in it.
 */
export function provideClient() {
  const server = new FakeServer();
  const client = new CameraAssistantClient({
    login: () => ({}),
    webSocket: server.WebSocket,
  });
  const root = document.createElement("div");
  new ContextProvider(root, { context: clientContext, initialValue: client });
  document.body.append(root);
  return { server, client, root };
}

export function rtspCamera(changes: Partial<RTSPCamera> = {}): RTSPCamera {
  return {
    id: "front-door",
    name: "Front door",
    owner: "local",
    source: "rtsp",
    streams: { main: "rtsp://192.0.2.24:554/", sub: null },
    recording: { mode: "continuous", streams: ["main"], pre_roll: 5 },
    enabled: true,
    external_ids: {},
    ...changes,
  };
}

export function matterCamera(
  changes: Partial<MatterCamera> = {},
): MatterCamera {
  return {
    id: "driveway",
    name: "Driveway",
    owner: "local",
    source: "matter",
    streams: { node_id: "18446744073709551615" },
    recording: { mode: "events", streams: ["main"], pre_roll: 3 },
    enabled: true,
    external_ids: {},
    ...changes,
  };
}
