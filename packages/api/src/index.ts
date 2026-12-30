/**
 * Typed client for the API of the Camera Assistant server.
 *
 * It imports from no other package in this repository.
 */
export {
  CameraAssistantClient,
  SCHEMA_VERSION,
  type ClientOptions,
  type ConnectionState,
  type ConnectionStateListener,
  type ServerEventListener,
} from "./client";
export type {
  Command,
  CommandArgs,
  CommandResults,
  CreatedToken,
} from "./commands";
export type { WebSocketConstructor } from "./connection";
export { APIError, ConnectionError, SchemaVersionError } from "./errors";
export type {
  Camera,
  Credentials as CameraCredentials,
  Edit as CameraEdit,
  Input as CameraInput,
  Code as ErrorCode,
  HealthItem,
  HealthState,
  LogLevel,
  Line as LogLine,
  LogOverrides,
  Login as LoginArgs,
  Owner,
  Recording as RecordingPolicy,
  Mode as RecordingMode,
  Stream as RecordingStream,
  Event as ServerEvent,
  ServerInfo,
  TokenInfo,
} from "./schema";
export { webSocketUrl } from "./url";
