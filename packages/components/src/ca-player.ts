import { mdiDownload } from "@mdi/js";
import { LitElement, css, html, nothing, type PropertyValues } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";

/**
 * Where to get a recording: the addresses of a playback answer of the server.
 *
 * Relative addresses resolve against the base address of the page.
 */
export interface Playback {
  /** A multivariant HLS playlist. It is what plays when it is there. */
  hls?: string | null;
  /** The recording as one MP4 file, to download, and to play when there is no HLS address. */
  mp4?: string | null;
}

/**
 * Why a recording does not play: it cannot be loaded, or the browser cannot play its format.
 */
export interface PlayerError {
  reason: "load" | "unsupported";
  /** The name of the codec that the browser cannot play, such as `H.265`, when it is known. */
  codec?: string;
}

export type PlayerTexts = Record<keyof typeof PLAYER_TEXTS, string>;

/**
 * The English texts of the player. `{codec}` is replaced by the name of the codec.
 */
export const PLAYER_TEXTS = {
  download: "Download",
  load_failed:
    "Cannot load the video. The server cannot be reached, or the link has expired.",
  unsupported: "This browser cannot play the format of this video.",
  unsupported_codec: "This video uses {codec}, which this browser cannot play.",
};

/**
 * Plays a recording, with the controls of the browser and a button to download it. It says so when
 * the recording cannot be loaded or the browser cannot play it.
 *
 * It takes the width it gets, and the height that fits the shape of the video.
 *
 * @fires ca-play - Playback started, or went on after a pause.
 * @fires ca-pause - Playback paused. This also happens at the end of the recording.
 * @fires ca-time - `currentTime` changed, by playing or by seeking.
 * @fires ca-end - The end of the recording is reached.
 * @fires {CustomEvent<PlayerError>} ca-error - The recording cannot be played. Set `playback` again
 *   to retry, with new addresses when the old ones have expired.
 */
@customElement("ca-player")
export class CaPlayer extends LitElement {
  static override styles = css`
    :host {
      display: block;
    }
    .frame {
      position: relative;
      border-radius: 12px;
      overflow: hidden;
    }
    video {
      display: block;
      width: 100%;
      max-height: 100vh;
      aspect-ratio: auto 16 / 9;
      background: #000000;
    }
    video[inert] {
      visibility: hidden;
    }
    .message {
      position: absolute;
      inset: 0;
      box-sizing: border-box;
      padding: 16px;
      display: grid;
      place-items: center;
      border: 1px solid var(--divider-color, rgba(128, 128, 128, 0.3));
      border-radius: inherit;
      background: var(--card-background-color, light-dark(#ffffff, #1c1c1c));
      color: var(--primary-text-color, light-dark(#141414, #e1e1e1));
      text-align: center;
    }
    .message:empty {
      display: none;
    }
    a {
      position: absolute;
      top: 8px;
      inset-inline-end: 8px;
      width: 40px;
      height: 40px;
      display: grid;
      place-items: center;
      border-radius: 50%;
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
      background: var(--card-background-color, light-dark(#ffffff, #1c1c1c));
      color: var(--primary-text-color, light-dark(#141414, #e1e1e1));
    }
    a:focus-visible {
      outline: 2px solid var(--primary-color, #03a9f4);
      outline-offset: 2px;
    }
    svg {
      width: 24px;
      height: 24px;
      fill: currentColor;
    }
  `;

  /**
   * What to play. A new value replaces what plays, and starts at the beginning. Without a value the
   * player is empty.
   */
  @property({ attribute: false })
  get playback(): Playback | undefined {
    return this._playback;
  }
  set playback(playback: Playback | undefined) {
    this._playback = playback;
    this._seekTo = undefined;
  }

  /** The texts of the player, for a host that translates them. */
  @property({ attribute: false }) texts: PlayerTexts = PLAYER_TEXTS;

  /**
   * The position in the recording, in seconds. Set it to seek. A position that is set while the
   * recording is loading applies as soon as that is possible.
   */
  get currentTime(): number {
    return this._seekTo ?? this._video?.currentTime ?? 0;
  }
  set currentTime(seconds: number) {
    this._seekTo = seconds;
    this._seek();
  }

  private _playback?: Playback;
  /** The position to seek to once the video is loaded. */
  private _seekTo?: number;
  /** Ends everything that loads or plays the current recording. */
  private _loading?: AbortController;
  @state() private _error?: PlayerError;
  @query("video") private readonly _video?: HTMLVideoElement;

  override connectedCallback(): void {
    super.connectedCallback();
    // The first update loads the recording. A player that is back on the page starts again.
    if (!this.hasUpdated) return;
    this._error = undefined;
    void this._load();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._unload();
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("playback")) this._error = undefined;
  }

  protected override updated(changed: PropertyValues<this>): void {
    if (changed.has("playback")) void this._load();
    this._seek();
  }

  protected override render() {
    const download = this.playback?.mp4;
    return html`
      <div class="frame">
        <video
          controls
          playsinline
          ?inert=${Boolean(this._error)}
          @loadedmetadata=${() => this._seek()}
          @play=${() => this._dispatch("ca-play")}
          @pause=${() => this._dispatch("ca-pause")}
          @timeupdate=${() => this._dispatch("ca-time")}
          @ended=${() => this._dispatch("ca-end")}
        ></video>
        <div class="message" role="alert">${this._message()}</div>
        ${
          download
            ? html`
                <a
                  href=${download}
                  download
                  title=${this.texts.download}
                  aria-label=${this.texts.download}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d=${mdiDownload}></path>
                  </svg>
                </a>
              `
            : nothing
        }
      </div>
    `;
  }

  private _message() {
    if (!this._error) return nothing;
    const { reason, codec } = this._error;
    if (reason === "load") return this.texts.load_failed;
    return codec
      ? this.texts.unsupported_codec.replace("{codec}", codec)
      : this.texts.unsupported;
  }

  private async _load(): Promise<void> {
    this._unload();
    // A player that is off the page loads when it is back.
    if (!this.isConnected) return;
    const { hls, mp4 } = this.playback ?? {};
    const address = hls || mp4;
    if (!address) return;

    const video = this._video!;
    const url = new URL(address, document.baseURI).href;
    this._loading = new AbortController();
    const { signal } = this._loading;
    if (!hls || playsHls(video)) {
      this._playDirectly(video, url, signal, !hls);
      return;
    }
    try {
      const { playHls } = await import("./hls-playback");
      if (signal.aborted) return;
      playHls(video, url, signal, (error) => this._fail(error));
    } catch {
      if (!signal.aborted) this._fail({ reason: "load" });
    }
  }

  private _playDirectly(
    video: HTMLVideoElement,
    url: string,
    signal: AbortSignal,
    isFile: boolean,
  ): void {
    const onError = async () => {
      // The browser reports a missing file and an unknown format as the same error.
      const reachable =
        video.error?.code !== MediaError.MEDIA_ERR_NETWORK &&
        (await isReachable(url, signal));
      if (signal.aborted) return;
      this._fail({ reason: reachable ? "unsupported" : "load" });
    };
    const onData = () => {
      // A browser that knows only the audio codec of a file plays the sound, without an error.
      if (!video.videoWidth) this._fail({ reason: "unsupported" });
    };
    video.addEventListener("error", () => void onError(), { signal });
    if (isFile) video.addEventListener("loadeddata", onData, { signal });
    video.src = url;
  }

  private _unload(): void {
    if (!this._loading) return;
    this._loading.abort();
    this._loading = undefined;
    this._video!.removeAttribute("src");
    // Without a source this drops what the browser has loaded.
    this._video!.load();
  }

  private _fail(error: PlayerError): void {
    this._unload();
    this._error = error;
    this._dispatch("ca-error", error);
  }

  private _seek(): void {
    if (this._seekTo === undefined || this.isUpdatePending) return;
    if (!this._video?.readyState) return;
    this._video.currentTime = this._seekTo;
    this._seekTo = undefined;
  }

  private _dispatch(type: string, detail?: PlayerError): void {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }
}

/**
 * Whether to use the browser's own HLS. Only Safari's is used: Chromium has one too, but it does
 * not follow the playlist of an event that is still open.
 */
function playsHls(video: HTMLVideoElement): boolean {
  // Of the browsers with their own HLS, Safari has ManagedMediaSource, and older iPhones have no
  // media source at all.
  return (
    video.canPlayType("application/vnd.apple.mpegurl") !== "" &&
    ("ManagedMediaSource" in window || !("MediaSource" in window))
  );
}

async function isReachable(url: string, signal: AbortSignal): Promise<boolean> {
  try {
    // A server may refuse HEAD on media, so this asks for the file and stops the download.
    const response = await fetch(url, { signal });
    void response.body?.cancel();
    return response.ok;
  } catch {
    return false;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ca-player": CaPlayer;
  }
}
