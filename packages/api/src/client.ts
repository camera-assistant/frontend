import type { Command, CommandArgs, CommandResults } from "./commands";
import { Connection, type WebSocketConstructor } from "./connection";
import { ConnectionError, SchemaVersionError } from "./errors";
import type {
  Camera,
  Event as ServerEvent,
  Edit,
  Input,
  Login,
  ServerInfo,
} from "./schema";
import { webSocketUrl } from "./url";

/**
 * The version of the server's schema that this client is written for.
 */
export const SCHEMA_VERSION = 1;

/**
 * - `disconnected`: there is no connection. After a lost connection the client tries again.
 * - `connecting`: the client is opening a connection or logging in.
 * - `connected`: logged in and ready for commands.
 * - `login_refused`: the login failed. The client does not try again by itself.
 * - `incompatible`: the client and the server have no schema version in common. The client does
 *   not try again by itself.
 */
export type ConnectionState =
  | "disconnected"
  | "connecting"
  | "connected"
  | "login_refused"
  | "incompatible";

export type ConnectionStateListener = (state: ConnectionState) => void;

export type ServerEventListener = (event: ServerEvent) => void;

export interface ClientOptions {
  /**
   * Returns the login: a username and password, a token, or an empty object for trusted ingress.
   *
   * The client calls it for every connection and keeps no copy. Answer without waiting for the
   * user, because the server closes a connection that has not logged in within 15 seconds. If it
   * throws, the login counts as refused.
   */
  login: () => Login | Promise<Login>;
  /** The address of the server's WebSocket. Defaults to `webSocketUrl()`. */
  url?: string;
  /** Replaces the global `WebSocket`, for example in a test. */
  webSocket?: WebSocketConstructor;
}

type Unsubscribe = () => void;

type CommandParameters<C extends Command> =
  Record<string, never> extends CommandArgs<C>
    ? [args?: CommandArgs<C>]
    : [args: CommandArgs<C>];

const MAX_RETRY_DELAY = 30_000;

/**
 * Client for the WebSocket API of the Camera Assistant server.
 *
 * It logs in on every connection and reconnects by itself when a connection is lost.
 */
export class CameraAssistantClient {
  private readonly _login: ClientOptions["login"];
  private readonly _url: string;
  private readonly _webSocket: WebSocketConstructor;
  private readonly _stateListeners = new Set<ConnectionStateListener>();
  private readonly _eventListeners = new Set<ServerEventListener>();
  private _state: ConnectionState = "disconnected";
  private _error: unknown = null;
  private _serverInfo: ServerInfo | null = null;
  private _connection: Connection | null = null;
  private _subscribed = false;
  private _failedAttempts = 0;
  private _retryTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(options: ClientOptions) {
    this._login = options.login;
    this._url = options.url ?? webSocketUrl();
    this._webSocket = options.webSocket ?? WebSocket;
  }

  get state(): ConnectionState {
    return this._state;
  }

  /**
   * Why the state is `login_refused` or `incompatible`: an `APIError`, a `SchemaVersionError` or
   * what `login` threw. `null` in the other states.
   */
  get error(): unknown {
    return this._error;
  }

  /**
   * What the server told about itself on the latest connection, or `null` before the first one.
   */
  get serverInfo(): ServerInfo | null {
    return this._serverInfo;
  }

  /**
   * Starts connecting, and keeps the connection up until `close()`.
   *
   * Follow the progress with `onStateChange`. Call it again to retry after a refused login, or to
   * retry a lost connection at once. It does nothing while connecting or connected.
   */
  connect(): void {
    if (this._connection) return;
    clearTimeout(this._retryTimer);
    const connection = new Connection(this._webSocket, this._url, {
      greeted: (info) => void this._start(connection, info),
      event: (event) => {
        for (const listener of this._eventListeners) listener(event);
      },
      lost: () => this._reconnectLater(),
    });
    this._connection = connection;
    this._subscribed = false;
    this._setState("connecting");
  }

  /**
   * Closes the connection and stops reconnecting. Commands without a reply are rejected.
   */
  close(): void {
    this._stop("disconnected");
  }

  /**
   * Sends a command and returns its result. Commands run one at a time, in the order of the calls.
   *
   * Rejects with an `APIError` when the server refuses the command, and with a `ConnectionError`
   * when the client is not connected or the connection closes before the reply. A command is never
   * sent again on a new connection.
   */
  command(
    command: "cameras/update",
    args: Extract<Edit, { camera: Input }>,
  ): Promise<Camera>;
  command<C extends Command>(
    command: C,
    ...args: CommandParameters<C>
  ): Promise<CommandResults[C]>;
  command(command: Command, args: CommandArgs<Command> = {}): Promise<unknown> {
    if (!this._connection || this._state !== "connected") {
      return Promise.reject(new ConnectionError());
    }
    return this._connection.request(command, args);
  }

  /**
   * Calls the listener for every event of the server, such as a camera that is added, updated or
   * removed. Returns a function that removes the listener.
   *
   * An event only names what changed. Events are missed while there is no connection, so fetch the
   * data again each time the state becomes `connected`. Add the listener before fetching, then no
   * change falls in between.
   */
  onEvent(listener: ServerEventListener): Unsubscribe {
    this._eventListeners.add(listener);
    if (this._connection && this._state === "connected") {
      this._subscribe(this._connection);
    }
    return () => this._eventListeners.delete(listener);
  }

  /**
   * Calls the listener with the new state after every change. Returns a function that removes the
   * listener.
   */
  onStateChange(listener: ConnectionStateListener): Unsubscribe {
    this._stateListeners.add(listener);
    return () => this._stateListeners.delete(listener);
  }

  private async _start(
    connection: Connection,
    info: ServerInfo,
  ): Promise<void> {
    this._serverInfo = info;
    if (info.min_supported_schema_version > SCHEMA_VERSION) {
      this._refuseVersion("client", info);
      return;
    }
    if (info.schema_version < SCHEMA_VERSION) {
      this._refuseVersion("server", info);
      return;
    }

    try {
      await connection.request("auth/login", await this._login());
    } catch (error) {
      // A connection that closed during the login is retried, not refused.
      if (this._connection === connection) this._stop("login_refused", error);
      return;
    }
    if (this._connection !== connection) return;

    this._failedAttempts = 0;
    // Subscribe before anyone can send a command, so no change is missed after a first list.
    this._subscribe(connection);
    this._setState("connected");
  }

  private _refuseVersion(
    outdated: "client" | "server",
    info: ServerInfo,
  ): void {
    this._stop(
      "incompatible",
      new SchemaVersionError(outdated, SCHEMA_VERSION, info),
    );
  }

  private _subscribe(connection: Connection): void {
    if (this._subscribed || this._eventListeners.size === 0) return;
    this._subscribed = true;
    connection.request("subscribe_events", {}).catch(() => {
      // Without the subscription the listeners would silently miss events.
      if (this._connection === connection) this._reconnectLater();
    });
  }

  private _reconnectLater(): void {
    // The upper bound is 2, 4, 8, 16, then 30 seconds. The jitter takes off up to half of it.
    const limit = Math.min(MAX_RETRY_DELAY, 2000 * 2 ** this._failedAttempts++);
    const delay = limit * (1 - Math.random() / 2);
    this._disconnect();
    this._retryTimer = setTimeout(() => this.connect(), delay);
    this._setState("disconnected");
  }

  private _stop(state: ConnectionState, error: unknown = null): void {
    this._disconnect();
    this._failedAttempts = 0;
    this._setState(state, error);
  }

  private _disconnect(): void {
    clearTimeout(this._retryTimer);
    const connection = this._connection;
    this._connection = null;
    connection?.close();
  }

  private _setState(state: ConnectionState, error: unknown = null): void {
    this._error = error;
    if (state === this._state) return;
    this._state = state;
    for (const listener of this._stateListeners) listener(state);
  }
}
