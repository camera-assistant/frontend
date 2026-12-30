import type { Code, ServerInfo } from "./schema";

/**
 * The server answered a command with an error.
 *
 * Branch on `errorCode`. `details` is English text for a person.
 */
export class APIError extends Error {
  override readonly name = "APIError";

  constructor(
    readonly errorCode: Code,
    readonly details: string,
  ) {
    super(`${errorCode}: ${details}`);
  }
}

/**
 * A command got no reply, because there is no connection or because it closed.
 *
 * The server may have carried out a command that was already sent.
 */
export class ConnectionError extends Error {
  override readonly name = "ConnectionError";

  constructor() {
    super("Not connected to the server");
  }
}

/**
 * The client and the server have no schema version in common.
 *
 * `outdated` names the side that needs an update.
 */
export class SchemaVersionError extends Error {
  override readonly name = "SchemaVersionError";

  constructor(
    readonly outdated: "client" | "server",
    clientVersion: number,
    server: ServerInfo,
  ) {
    super(
      `The ${outdated} is too old: the client has schema version ${clientVersion}, ` +
        `the server supports ${server.min_supported_schema_version} to ${server.schema_version}`,
    );
  }
}
