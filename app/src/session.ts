import {
  CameraAssistantClient,
  type ClientOptions,
  type ConnectionState,
  type CreatedToken,
  type LoginArgs,
} from "@camera-assistant/api";
import { localize } from "./localize";

/**
 * - `connecting`: opening the first connection.
 * - `unreachable`: no connection was made yet. The client keeps trying.
 * - `signed_out`: the user has to sign in.
 * - `signing_in`: the server is checking the user name and password.
 * - `connected`: signed in and ready for commands.
 * - `reconnecting`: the connection was lost. The client keeps trying.
 * - `incompatible`: the app and the server have no schema version in common.
 */
export type SessionState =
  | "connecting"
  | "unreachable"
  | "signed_out"
  | "signing_in"
  | "connected"
  | "reconnecting"
  | "incompatible";

export interface Credentials {
  username: string;
  password: string;
}

// The browser shares its storage between all apps on the same host.
const STORAGE_KEY = "camera-assistant.token";

/**
 * Signs in to the server and keeps the user signed in with a token in the browser's storage.
 *
 * Start it with `client.connect()`. The options go to the client.
 */
export class Session {
  readonly client: CameraAssistantClient;
  private readonly _listeners = new Set<() => void>();
  private _state: SessionState = "connecting";
  private _passwordRefused = false;
  private _credentials: Credentials | null = null;
  private _method: "password" | "token" | "ingress" = "ingress";

  constructor(options: Pick<ClientOptions, "url" | "webSocket"> = {}) {
    this.client = new CameraAssistantClient({
      ...options,
      login: () => this._login(),
    });
    this.client.onStateChange((state) => this._follow(state));
  }

  get state(): SessionState {
    return this._state;
  }

  /**
   * Whether the server refused the user name and password of the last `signIn()`.
   */
  get passwordRefused(): boolean {
    return this._passwordRefused;
  }

  /**
   * Whether the user can sign out. Not when Home Assistant's ingress signed the user in.
   */
  get canSignOut(): boolean {
    return this._method !== "ingress";
  }

  /**
   * Calls the listener after every change of the state. Returns a function that removes the
   * listener.
   */
  onChange(listener: () => void): () => void {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  /**
   * Signs in with a user name and password. Follow the result with `onChange`.
   */
  signIn(credentials: Credentials): void {
    this._credentials = credentials;
    this._passwordRefused = false;
    this.client.connect();
  }

  /**
   * Revokes and forgets the token, and closes the connection.
   */
  async signOut(): Promise<void> {
    const token = storedToken();
    localStorage.removeItem(STORAGE_KEY);
    if (token) {
      // The user is signed out here, also when the server cannot revoke the token.
      await this.client
        .command("auth/token_revoke", { id: token.id })
        .catch(() => {});
    }
    this._setState("signed_out");
    this.client.close();
  }

  private _login(): LoginArgs {
    const credentials = this._credentials;
    this._credentials = null;
    if (credentials) {
      this._method = "password";
      return { username: credentials.username, password: credentials.password };
    }
    const token = storedToken();
    if (token) {
      this._method = "token";
      return { token: token.token };
    }
    this._method = "ingress";
    return {};
  }

  private _follow(state: ConnectionState): void {
    switch (state) {
      case "connecting":
        // A retry stays "unreachable" or "reconnecting" until it succeeds.
        if (this._state === "signed_out") this._setState("signing_in");
        break;
      case "connected":
        if (this._method === "password") void this._createToken();
        this._setState("connected");
        break;
      case "disconnected":
        if (this._state === "connected") this._setState("reconnecting");
        else if (this._state === "connecting" || this._state === "signing_in") {
          this._setState("unreachable");
        }
        break;
      case "login_refused":
        if (this._method === "token") localStorage.removeItem(STORAGE_KEY);
        this._passwordRefused = this._method === "password";
        this._setState("signed_out");
        break;
      case "incompatible":
        this._setState("incompatible");
        break;
    }
  }

  private async _createToken(): Promise<void> {
    const name = localize("session.token_name", { browser: browserName() });
    try {
      const token = await this.client.command("auth/token_create", { name });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(token));
    } catch {
      // Without a token the user stays signed in until this connection closes.
    }
  }

  private _setState(state: SessionState): void {
    this._state = state;
    for (const listener of this._listeners) listener();
  }
}

function storedToken(): CreatedToken | null {
  return JSON.parse(
    localStorage.getItem(STORAGE_KEY) ?? "null",
  ) as CreatedToken | null;
}

function browserName(): string {
  const { userAgent } = navigator;
  // Edge also names Chrome, and all of them name Safari.
  if (/Edg/.test(userAgent)) return "Edge";
  if (/Firefox|FxiOS/.test(userAgent)) return "Firefox";
  if (/Chrome|CriOS/.test(userAgent)) return "Chrome";
  if (/Safari/.test(userAgent)) return "Safari";
  return localize("session.unknown_browser");
}
