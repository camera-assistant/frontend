import type {
  Camera,
  HealthItem,
  Line,
  Output,
  Request,
  ServerInfo,
  TokenInfo,
} from "./schema";

/**
 * The commands a caller can send. The client sends `auth/login` and `subscribe_events` itself.
 */
export type Command = Exclude<
  Request["command"],
  "auth/login" | "subscribe_events"
>;

/**
 * The arguments of a command.
 */
export type CommandArgs<C extends Request["command"]> = Extract<
  Request,
  { command: C }
>["args"];

/**
 * A new API token. The server never shows the secret in `token` again.
 */
export type CreatedToken = Extract<Output, { token: string }>;

/**
 * The result of each command. The server's empty object arrives as `undefined`.
 */
export interface CommandResults {
  "auth/token_create": CreatedToken;
  "auth/tokens_list": TokenInfo[];
  "auth/token_revoke": void;
  "server/info": ServerInfo;
  "cameras/list": Camera[];
  "cameras/get": Camera;
  "cameras/add": Camera;
  // The camera when it is replaced, nothing for the other edits.
  "cameras/update": Camera | void;
  "cameras/remove": void;
  "health/get": HealthItem[];
  "logs/get": Line[];
  "logs/set_level": void;
}
