/**
 * Makes the test stream of the player's demo page in packages/components/demo/stream, in the shape
 * of the server's recordings. The picture and the tone are FFmpeg's own test sources.
 *
 * Usage: npm run make-test-stream, with ffmpeg on the path, built with libx264 and libx265
 */
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

interface Range {
  offset: number;
  size: number;
}

interface Track {
  kind: "video" | "audio";
  /** The RFC 6381 name of the codec. */
  codec: string;
  data: Buffer;
  init: Range;
  /** A `moof` with the `prft` before it and the `mdat` after it, one per keyframe. */
  fragments: Range[];
}

const FRAME_RATE = 15;
const SIZE = { width: 320, height: 180 };
const START = Date.UTC(2030, 0, 1, 12);
const FRAGMENT_SECONDS = 1;
const FRAGMENTS_PER_FILE = 4;

const target = fileURLToPath(
  new URL("../packages/components/demo/stream/", import.meta.url),
);
const work = mkdtempSync(join(tmpdir(), "test-stream-"));

try {
  rmSync(target, { recursive: true, force: true });
  const keyframes = `keyint=${FRAME_RATE}:min-keyint=${FRAME_RATE}:scenecut=0:bframes=0`;
  const h264 = encode("h264", 8, [
    ...["-c:v", "libx264", "-preset", "veryslow", "-crf", "30"],
    ...["-x264-params", keyframes],
  ]);
  const h265 = encode("h265", 4, [
    ...["-c:v", "libx265", "-crf", "32", "-tag:v", "hvc1"],
    ...["-x265-params", `${keyframes}:log-level=error`],
  ]);
  for (const [name, tracks] of Object.entries({ h264, h265 })) {
    writeStream(name, tracks);
    writeDownload(name, tracks);
  }
} finally {
  rmSync(work, { recursive: true });
}

/**
 * Encodes the test sources and returns their tracks, each in a file of its own.
 */
function encode(name: string, seconds: number, codec: string[]): Track[] {
  const { width, height } = SIZE;
  const manifest = join(work, `${name}.mpd`);
  ffmpeg(
    ...["-f", "lavfi", "-t", `${seconds}`],
    ...["-i", `testsrc=size=${width}x${height}:rate=${FRAME_RATE}`],
    ...["-f", "lavfi", "-t", `${seconds}`],
    ...["-i", "sine=frequency=440:beep_factor=2:sample_rate=16000"],
    ...["-map", "0:v", "-pix_fmt", "yuv420p", ...codec],
    ...["-map", "1:a", "-c:a", "aac", "-b:a", "24k"],
    // FFmpeg's DASH writer is the one that cuts the audio where it cuts the video.
    ...["-f", "dash", "-single_file", "1", "-frag_type", "none"],
    ...["-seg_duration", `${FRAGMENT_SECONDS}`],
    ...["-format_options", "write_prft=pts", manifest],
  );
  const names = readFileSync(manifest, "utf8").matchAll(/codecs="(.+?)"/g);
  return [...names].map(([, codec], index) => {
    const data = readFileSync(join(work, `${name}-stream${index}.mp4`));
    return { kind: index ? "audio" : "video", codec, ...split(data) };
  });
}

/**
 * Splits a fragmented MP4 file into its init segment and its fragments, without the `sidx` boxes
 * that FFmpeg adds.
 */
function split(file: Buffer): Pick<Track, "data" | "init" | "fragments"> {
  const parts: Buffer[] = [];
  const fragments: Range[] = [];
  let init: Range = { offset: 0, size: 0 };
  let start = 0;
  let end = 0;
  for (let offset = 0; offset < file.length;) {
    const size = file.readUInt32BE(offset);
    const type = file.toString("latin1", offset + 4, offset + 8);
    if (type !== "sidx") {
      parts.push(file.subarray(offset, offset + size));
      end += size;
    }
    if (type === "moov") init = { offset: start, size: end - start };
    if (type === "mdat") fragments.push({ offset: start, size: end - start });
    if (type === "moov" || type === "mdat") start = end;
    offset += size;
  }
  return { data: Buffer.concat(parts), init, fragments };
}

/**
 * Writes the segment files of the tracks and the playlists over them.
 */
function writeStream(name: string, tracks: Track[]): void {
  mkdirSync(join(target, name), { recursive: true });
  for (const track of tracks) {
    write(`${name}/${track.kind}.m3u8`, mediaPlaylist(name, track));
  }
  write(`${name}/index.m3u8`, multivariantPlaylist(tracks));
}

function mediaPlaylist(name: string, track: Track): string {
  const { kind, data, init, fragments } = track;
  const lines = [
    "#EXTM3U",
    "#EXT-X-VERSION:6",
    `#EXT-X-TARGETDURATION:${FRAGMENT_SECONDS}`,
    "#EXT-X-PLAYLIST-TYPE:VOD",
    "#EXT-X-INDEPENDENT-SEGMENTS",
  ];
  for (let first = 0; first < fragments.length; first += FRAGMENTS_PER_FILE) {
    const inFile = fragments.slice(first, first + FRAGMENTS_PER_FILE);
    const file = `${kind}-${first / FRAGMENTS_PER_FILE + 1}.mp4`;
    write(
      `${name}/${file}`,
      Buffer.concat([init, ...inFile].map((range) => bytes(data, range))),
    );
    const time = new Date(START + first * FRAGMENT_SECONDS * 1000);
    lines.push(
      `#EXT-X-MAP:URI="${file}",BYTERANGE="${init.size}@0"`,
      `#EXT-X-PROGRAM-DATE-TIME:${time.toISOString()}`,
    );
    let offset = init.size;
    for (const { size } of inFile) {
      lines.push(
        `#EXTINF:${FRAGMENT_SECONDS.toFixed(3)},`,
        `#EXT-X-BYTERANGE:${size}@${offset}`,
        file,
      );
      offset += size;
    }
  }
  return [...lines, "#EXT-X-ENDLIST", ""].join("\n");
}

function multivariantPlaylist(tracks: Track[]): string {
  const attributes = [
    `BANDWIDTH=${tracks.map(peakBandwidth).reduce((a, b) => a + b)}`,
    `CODECS="${tracks.map(({ codec }) => codec).join(",")}"`,
    `RESOLUTION=${SIZE.width}x${SIZE.height}`,
    'AUDIO="audio"',
  ];
  const audio =
    '#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="Audio",DEFAULT=YES,AUTOSELECT=YES,URI="audio.m3u8"';
  return [
    "#EXTM3U",
    "#EXT-X-VERSION:6",
    "#EXT-X-INDEPENDENT-SEGMENTS",
    audio,
    `#EXT-X-STREAM-INF:${attributes.join(",")}`,
    "video.m3u8",
    "",
  ].join("\n");
}

function peakBandwidth({ fragments }: Track): number {
  const largest = Math.max(...fragments.map(({ size }) => size));
  return Math.ceil((largest * 8) / FRAGMENT_SECONDS);
}

/**
 * Writes the tracks as one fragmented MP4 file, with all tracks in every fragment.
 */
function writeDownload(name: string, tracks: Track[]): void {
  const inputs = tracks.flatMap(({ kind, data }) => {
    const file = join(work, `${name}-${kind}.mp4`);
    writeFileSync(file, data);
    return ["-i", file];
  });
  ffmpeg(
    ...inputs,
    ...tracks.flatMap((_, index) => ["-map", `${index}`]),
    ...[
      "-c",
      "copy",
      "-movflags",
      "empty_moov+frag_keyframe+default_base_moof",
    ],
    join(target, `${name}.mp4`),
  );
}

function bytes(data: Buffer, { offset, size }: Range): Buffer {
  return data.subarray(offset, offset + size);
}

function write(file: string, content: string | Buffer): void {
  writeFileSync(join(target, file), content);
}

function ffmpeg(...args: string[]): void {
  execFileSync("ffmpeg", ["-v", "error", "-fflags", "+bitexact", ...args], {
    stdio: "inherit",
  });
}
