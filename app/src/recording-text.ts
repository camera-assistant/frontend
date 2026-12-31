import type { RecordingPolicy } from "@camera-assistant/api";
import { localize } from "./localize";

/**
 * Returns the text that tells the user when a camera is set to record.
 */
export function recordingText({ mode, pre_roll }: RecordingPolicy): string {
  if (mode !== "events") return localize(`camera.recording_${mode}`);
  return pre_roll === 1
    ? localize("settings.recording_events_one")
    : localize("settings.recording_events", { seconds: pre_roll });
}
