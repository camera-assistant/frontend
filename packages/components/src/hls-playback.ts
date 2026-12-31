import Hls, { type ErrorData } from "hls.js";
import type { PlayerError } from "./ca-player";

const CODEC_NAMES: Record<string, string> = {
  avc1: "H.264",
  hvc1: "H.265",
  hev1: "H.265",
  mp4a: "AAC",
  opus: "Opus",
};

/**
 * Plays an HLS address in a video element with hls.js, until the signal is aborted.
 *
 * Pass an absolute address. `onError` is called when the playback cannot go on.
 */
export function playHls(
  video: HTMLVideoElement,
  url: string,
  signal: AbortSignal,
  onError: (error: PlayerError) => void,
): void {
  if (!Hls.isSupported()) {
    onError({ reason: "unsupported" });
    return;
  }
  let codecs = "";
  // Without a start position, hls.js starts a recording that is still open near its end.
  const hls = new Hls({ startPosition: 0 });
  signal.addEventListener("abort", () => hls.destroy());
  hls.on(Hls.Events.MANIFEST_LOADED, (_event, { levels }) => {
    codecs = levels[0]?.attrs.CODECS ?? "";
  });
  hls.on(Hls.Events.ERROR, (_event, data) => {
    // hls.js recovers from the other errors by itself.
    if (data.fatal) onError(playerError(data, codecs));
  });
  hls.loadSource(url);
  hls.attachMedia(video);
}

function playerError(data: ErrorData, codecs: string): PlayerError {
  if (data.type === Hls.ErrorTypes.NETWORK_ERROR) return { reason: "load" };
  const codec = unsupportedCodec(codecs);
  return codec ? { reason: "unsupported", codec } : { reason: "unsupported" };
}

/**
 * Returns the name of the first codec that the browser cannot play in the `CODECS` of a playlist.
 */
function unsupportedCodec(codecs: string): string | undefined {
  const codec = codecs
    .split(",")
    .find(
      (name) => !MediaSource.isTypeSupported(`video/mp4; codecs="${name}"`),
    );
  return codec && (CODEC_NAMES[codec.split(".")[0].toLowerCase()] ?? codec);
}
