import { APIError } from "@camera-assistant/api";
import { localize } from "./localize";

/**
 * Returns the text that tells the user why a command failed. Pass what the command rejected with.
 */
export function errorText(error: unknown): string {
  return error instanceof APIError
    ? localize("error.refused", { details: error.details })
    : localize("error.no_reply");
}
