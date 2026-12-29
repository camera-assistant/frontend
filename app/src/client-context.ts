import type { CameraAssistantClient } from "@camera-assistant/api";
import { createContext } from "@lit/context";

/**
 * The client that `ca-app` shares with the pages.
 */
export const clientContext = createContext<CameraAssistantClient>(
  Symbol("client"),
);
