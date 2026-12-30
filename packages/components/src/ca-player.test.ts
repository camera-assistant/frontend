// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import "./ca-player";
import type { CaPlayer, Playback, PlayerError } from "./ca-player";
import { PLAYER_TEXTS } from "./ca-player";

type Listener = (event: string, data: unknown) => void;

const hlsJs = vi.hoisted(() => ({
  loaded: false,
  supported: true,
  players: [] as FakeHls[],
}));

class FakeHls {
  static Events = { MANIFEST_LOADED: "loaded", ERROR: "error" };
  static ErrorTypes = { NETWORK_ERROR: "network", MEDIA_ERROR: "media" };
  static isSupported = () => hlsJs.supported;

  destroy = vi.fn();
  loadSource = vi.fn();
  attachMedia = vi.fn();
  private _listeners = new Map<string, Listener>();

  constructor(readonly config?: object) {
    hlsJs.players.push(this);
  }

  on(event: string, listener: Listener) {
    this._listeners.set(event, listener);
  }

  emit(event: string, data: unknown) {
    this._listeners.get(event)?.(event, data);
  }
}

vi.mock("hls.js", () => {
  hlsJs.loaded = true;
  return { default: FakeHls };
});

const HLS = "api/playback/1.m3u8?sig=a";
const MP4 = "api/download/1.mp4?sig=b";

let player: CaPlayer;
let base: HTMLBaseElement;
let reachable: ReturnType<typeof vi.fn>;

beforeEach(() => {
  hlsJs.supported = true;
  hlsJs.players = [];
  base = document.createElement("base");
  base.href = "http://host/prefix/";
  document.head.append(base);
  vi.stubGlobal("MediaError", { MEDIA_ERR_NETWORK: 2 });
  vi.stubGlobal("MediaSource", {
    isTypeSupported: (type: string) => !/hvc1|hev1|xyz/.test(type),
  });
  reachable = vi.fn(() => Promise.resolve(new Response()));
  vi.stubGlobal("fetch", reachable);
  player = document.createElement("ca-player");
  document.body.append(player);
});

afterEach(() => {
  player.remove();
  base.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// This test comes first, because a module loads only once.
test("loads hls.js only when it plays with it", async () => {
  await play({ mp4: MP4 });
  hasOwnHls("Safari");
  await play({ hls: HLS });
  expect(hlsJs.loaded).toBe(false);

  hasOwnHls("Chromium");
  await play({ hls: HLS });
  expect(hlsJs.loaded).toBe(true);
});

test("plays HLS with hls.js, also when there is an MP4 address", async () => {
  await play({ hls: HLS, mp4: MP4 });
  const [hls] = hlsJs.players;
  expect(hls.loadSource).toHaveBeenCalledWith(`http://host/prefix/${HLS}`);
  expect(hls.attachMedia).toHaveBeenCalledWith(video());
  expect(video().hasAttribute("src")).toBe(false);
});

test("starts a recording that is still open at its beginning", async () => {
  await play({ hls: HLS });
  expect(hlsJs.players[0].config).toEqual({ startPosition: 0 });
});

test.each(["Safari", "old iPhone"] as const)(
  "plays HLS with the browser's own player: %s",
  async (browser) => {
    hasOwnHls(browser);
    await play({ hls: HLS, mp4: MP4 });
    expect(video().src).toBe(`http://host/prefix/${HLS}`);
    expect(hlsJs.players).toEqual([]);
  },
);

test("plays MP4 with the video element", async () => {
  await play({ hls: null, mp4: MP4 });
  expect(video().src).toBe(`http://host/prefix/${MP4}`);
  expect(hlsJs.players).toEqual([]);
});

test("has a download button when there is an MP4 address", async () => {
  await play({ hls: HLS });
  expect(download()).toBeNull();

  await play({ hls: HLS, mp4: MP4 });
  expect(download()?.getAttribute("href")).toBe(MP4);
  expect(download()?.hasAttribute("download")).toBe(true);
  expect(download()?.getAttribute("aria-label")).toBe("Download");
});

test("tells the host what happens", async () => {
  const events: string[] = [];
  for (const type of ["ca-play", "ca-time", "ca-pause", "ca-end"]) {
    player.addEventListener(type, () => events.push(type));
  }
  await play({ mp4: MP4 });
  for (const type of ["play", "timeupdate", "pause", "ended"]) {
    video().dispatchEvent(new Event(type));
  }
  expect(events).toEqual(["ca-play", "ca-time", "ca-pause", "ca-end"]);
});

test("names the codec that hls.js cannot play", async () => {
  await play({ hls: HLS });
  await failHls("media", { codecs: "hvc1.1.6.L93.B0,mp4a.40.2" });
  expect(message()).toBe(
    "This video uses H.265, which this browser cannot play.",
  );
  expect(hlsJs.players[0].destroy).toHaveBeenCalledOnce();
  expect(video().hasAttribute("inert")).toBe(true);
});

test.each([
  ["the other name of H.265", "hev1.2.4.L120.B0,mp4a.40.2", "H.265"],
  ["an unknown name", "avc1.64001f,xyz.1", "xyz.1"],
  ["no unsupported codec", "avc1.64001f", undefined],
  ["no codecs", undefined, undefined],
])("reports a video that hls.js cannot play: %s", async (_, codecs, codec) => {
  const errors = listenForErrors();
  await play({ hls: HLS });
  await failHls("media", { codecs });
  expect(errors).toEqual([
    codec ? { reason: "unsupported", codec } : { reason: "unsupported" },
  ]);
  if (!codec) expect(message()).toBe(PLAYER_TEXTS.unsupported);
});

test("says that hls.js cannot load the video", async () => {
  const errors = listenForErrors();
  await play({ hls: HLS });
  await failHls("network");
  expect(message()).toBe(PLAYER_TEXTS.load_failed);
  expect(errors).toEqual([{ reason: "load" }]);
});

test("leaves the errors that hls.js recovers from to hls.js", async () => {
  await play({ hls: HLS });
  await failHls("network", { fatal: false });
  expect(message()).toBe("");
  expect(hlsJs.players[0].destroy).not.toHaveBeenCalled();
});

test("reports a browser without any HLS", async () => {
  hlsJs.supported = false;
  await play({ hls: HLS });
  expect(message()).toBe(PLAYER_TEXTS.unsupported);
  expect(hlsJs.players).toEqual([]);
});

test.each([
  ["unsupported", 4, true],
  ["load", 4, false],
  ["load", 2, true],
] as const)(
  "reports '%s' for error %d of the video element, with the file reachable: %s",
  async (reason, code, ok) => {
    reachable.mockResolvedValue(new Response("", { status: ok ? 200 : 403 }));
    const errors = listenForErrors();
    await play({ mp4: MP4 });
    vi.spyOn(video(), "error", "get").mockReturnValue({ code } as MediaError);
    video().dispatchEvent(new Event("error"));
    await settle();
    expect(errors).toEqual([{ reason }]);
    expect(video().hasAttribute("src")).toBe(false);
  },
);

test("asks for the file itself, and leaves its content", async () => {
  const response = new Response("video");
  const cancel = vi.spyOn(response.body!, "cancel");
  reachable.mockResolvedValue(response);
  await play({ mp4: MP4 });
  video().dispatchEvent(new Event("error"));
  await settle();
  const [url, request] = reachable.mock.calls[0] as [string, RequestInit];
  expect(url).toBe(`http://host/prefix/${MP4}`);
  expect(request.method).toBeUndefined();
  expect(cancel).toHaveBeenCalledOnce();
});

test("reports a server that does not answer", async () => {
  reachable.mockRejectedValue(new TypeError("Failed to fetch"));
  await play({ mp4: MP4 });
  video().dispatchEvent(new Event("error"));
  await settle();
  expect(message()).toBe(PLAYER_TEXTS.load_failed);
});

test("reports a video that plays without a picture", async () => {
  await play({ mp4: MP4 });
  let width = 320;
  Object.defineProperty(video(), "videoWidth", { get: () => width });
  video().dispatchEvent(new Event("loadeddata"));
  await settle();
  expect(message()).toBe("");

  width = 0;
  video().dispatchEvent(new Event("loadeddata"));
  await settle();
  expect(message()).toBe(PLAYER_TEXTS.unsupported);
});

test("leaves the picture of the browser's own HLS to the browser", async () => {
  hasOwnHls("Safari");
  await play({ hls: HLS });
  expect(video().src).toBe("http://host/prefix/api/playback/1.m3u8?sig=a");
  video().dispatchEvent(new Event("loadeddata"));
  await settle();
  expect(message()).toBe("");
});

test("shows the texts of the host", async () => {
  player.texts = {
    ...PLAYER_TEXTS,
    download: "Downloaden",
    unsupported_codec: "Geen {codec}",
  };
  await play({ hls: HLS, mp4: MP4 });
  await failHls("media", { codecs: "hvc1.1.6.L93.B0" });
  expect(download()?.title).toBe("Downloaden");
  expect(message()).toBe("Geen H.265");
});

test("replaces what plays, and its message", async () => {
  await play({ hls: HLS });
  await play({ hls: "2.m3u8" });
  const [first, second] = hlsJs.players;
  expect(first.destroy).toHaveBeenCalledOnce();
  expect(second.loadSource).toHaveBeenCalledWith("http://host/prefix/2.m3u8");

  await failHls("network", { player: second });
  await play({ mp4: MP4 });
  expect(message()).toBe("");
  expect(video().src).toBe(`http://host/prefix/${MP4}`);
});

test("does not start a recording that is replaced while hls.js loads", async () => {
  player.playback = { hls: HLS };
  await player.updateComplete;
  await play({ mp4: MP4 });
  expect(hlsJs.players).toEqual([]);
});

test("frees the video without a recording", async () => {
  await play({ mp4: MP4 });
  const load = vi.spyOn(video(), "load");
  await play(undefined);
  expect(video().hasAttribute("src")).toBe(false);
  expect(load).toHaveBeenCalledOnce();
});

test("stops when it leaves the page, and starts again when it is back", async () => {
  await play({ hls: HLS });
  player.remove();
  expect(hlsJs.players[0].destroy).toHaveBeenCalledOnce();

  document.body.append(player);
  await settle();
  expect(hlsJs.players).toHaveLength(2);
});

test("drops the message of a failure when it is back on the page", async () => {
  await play({ hls: HLS });
  await failHls("network");
  player.remove();
  document.body.append(player);
  await settle();
  expect(message()).toBe("");
  expect(video().hasAttribute("inert")).toBe(false);
  expect(hlsJs.players).toHaveLength(2);
});

test("loads a recording that it gets off the page once it is back", async () => {
  await play({ mp4: "1.mp4" });
  player.playback = { mp4: MP4 };
  player.remove();
  await settle();
  expect(video().hasAttribute("src")).toBe(false);

  document.body.append(player);
  await settle();
  expect(video().src).toBe(`http://host/prefix/${MP4}`);
});

test("stops asking for the file when it leaves the page", async () => {
  await play({ mp4: MP4 });
  const errors = listenForErrors();
  video().dispatchEvent(new Event("error"));
  const [, { signal }] = reachable.mock.calls[0] as [string, RequestInit];
  player.remove();
  await settle();
  expect(signal?.aborted).toBe(true);
  expect(errors).toEqual([]);
});

test("seeks once the recording is loaded", async () => {
  let ready = 1;
  await play({ mp4: MP4 });
  vi.spyOn(video(), "readyState", "get").mockImplementation(() => ready);
  player.currentTime = 3;
  expect(video().currentTime).toBe(3);

  player.playback = { mp4: "2.mp4" };
  player.currentTime = 20;
  expect(video().currentTime).toBe(3);
  expect(player.currentTime).toBe(20);
  ready = 0;
  await settle();
  expect(video().currentTime).toBe(3);

  ready = 1;
  video().dispatchEvent(new Event("loadedmetadata"));
  expect(video().currentTime).toBe(20);

  // The position belongs to the recording that it was set for.
  ready = 0;
  player.currentTime = 40;
  await play({ mp4: "3.mp4" });
  ready = 1;
  video().dispatchEvent(new Event("loadedmetadata"));
  expect(video().currentTime).toBe(20);
});

async function play(playback: Playback | undefined): Promise<void> {
  player.playback = playback;
  await settle();
}

async function settle(): Promise<void> {
  await vi.dynamicImportSettled();
  await player.updateComplete;
  await new Promise((resolve) => setTimeout(resolve));
  await player.updateComplete;
}

/**
 * Gives the video element HLS of its own, and the page the media sources of that browser.
 */
function hasOwnHls(browser: "Safari" | "Chromium" | "old iPhone"): void {
  vi.spyOn(HTMLMediaElement.prototype, "canPlayType").mockReturnValue("maybe");
  if (browser === "Safari") vi.stubGlobal("ManagedMediaSource", class {});
  else Reflect.deleteProperty(window, "ManagedMediaSource");
  if (browser === "old iPhone") Reflect.deleteProperty(window, "MediaSource");
}

async function failHls(
  type: "network" | "media",
  {
    codecs,
    fatal = true,
    player: hls = hlsJs.players[0],
  }: { codecs?: string; fatal?: boolean; player?: FakeHls } = {},
): Promise<void> {
  hls.emit("loaded", { levels: [{ attrs: { CODECS: codecs } }] });
  hls.emit("error", { type, fatal });
  await settle();
}

function listenForErrors(): PlayerError[] {
  const errors: PlayerError[] = [];
  player.addEventListener("ca-error", (event) => {
    errors.push((event as CustomEvent<PlayerError>).detail);
  });
  return errors;
}

function video(): HTMLVideoElement {
  return player.renderRoot.querySelector("video")!;
}

function download(): HTMLAnchorElement | null {
  return player.renderRoot.querySelector("a");
}

function message(): string {
  return player.renderRoot.querySelector('[role="alert"]')!.textContent.trim();
}
