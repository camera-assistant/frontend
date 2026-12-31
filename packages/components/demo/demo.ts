import type { Playback, PlayerError } from "../src";
import "../src";

const RECORDINGS: Record<string, Playback> = {
  "HLS and MP4": { hls: "stream/h264/index.m3u8", mp4: "stream/h264.mp4" },
  "MP4 only": { mp4: "stream/h264.mp4" },
  "H.265, HLS": { hls: "stream/h265/index.m3u8", mp4: "stream/h265.mp4" },
  "H.265, MP4 only": { mp4: "stream/h265.mp4" },
  "Broken address, HLS": { hls: "stream/missing.m3u8" },
  "Broken address, MP4 only": { mp4: "stream/missing.mp4" },
};

const names = Object.keys(RECORDINGS);
const current =
  new URLSearchParams(location.search).get("recording") ?? names[0];
const player = document.querySelector("ca-player")!;

for (const name of names) {
  const link = document.createElement("a");
  link.href = `?${new URLSearchParams({ recording: name })}`;
  link.textContent = name;
  if (name === current) link.ariaCurrent = "page";
  document.querySelector("nav")!.append(link);
}

for (const type of ["ca-play", "ca-pause", "ca-end", "ca-error"]) {
  player.addEventListener(type, (event) => {
    const { detail } = event as CustomEvent<PlayerError | null>;
    const item = document.createElement("li");
    item.textContent = detail ? `${type} ${JSON.stringify(detail)}` : type;
    document.querySelector("ol")!.append(item);
  });
}
player.addEventListener("ca-time", () => {
  document.querySelector("output")!.value = player.currentTime.toFixed(1);
});

player.playback = RECORDINGS[current];
