import type {
  Code,
  Event as CameraEvent,
  Output,
  Request,
  ServerInfo,
} from "./schema";

export const serverInfo: ServerInfo = {
  server_id: "0123456789abcdef0123456789abcdef",
  server_version: "1.2.3",
  schema_version: 1,
  min_supported_schema_version: 1,
};

/**
 * Plays the server for a client under test. Pass its `WebSocket` to the client, then answer from
 * the test through `connection`.
 */
export class FakeServer {
  /** Every connection the client has opened, oldest first. */
  readonly connections: FakeConnection[] = [];
  readonly WebSocket: new (url: string) => FakeConnection;

  constructor() {
    const { connections } = this;
    this.WebSocket = class extends FakeConnection {
      constructor(url: string) {
        super(url);
        connections.push(this);
      }
    };
  }

  /** The latest connection. */
  get connection(): FakeConnection {
    const connection = this.connections.at(-1);
    if (!connection) throw new Error("The client has not connected");
    return connection;
  }
}

/**
 * One connection: the client's WebSocket, with methods that act as the server.
 */
export class FakeConnection extends EventTarget {
  /** Every request the client has sent, oldest first. */
  readonly requests: Request[] = [];
  closed = false;
  private _answered = 0;

  constructor(readonly url: string) {
    super();
  }

  /** The commands the client has sent, oldest first. */
  get commands(): string[] {
    return this.requests.map(({ command }) => command);
  }

  /** Called by the client. */
  send(data: string): void {
    if (this.closed) throw new Error("The connection is closed");
    this.requests.push(JSON.parse(data) as Request);
  }

  /** Called by the client. As in a browser, the close event follows later. */
  close(): void {
    queueMicrotask(() => this.drop());
  }

  greet(info: Partial<ServerInfo> = {}): Promise<void> {
    return this._deliver({ ...serverInfo, ...info });
  }

  /** Answers the oldest request that has no answer yet. */
  reply(result: Output = {}): Promise<void> {
    return this._deliver({ message_id: this._nextMessageId(), result });
  }

  /** Refuses the oldest request that has no answer yet. */
  fail(errorCode: Code, details: string): Promise<void> {
    return this._deliver({
      message_id: this._nextMessageId(),
      error_code: errorCode,
      details,
    });
  }

  sendEvent(event: CameraEvent): Promise<void> {
    return this._deliver(event);
  }

  /** Closes the connection. */
  drop(): void {
    if (this.closed) return;
    this.closed = true;
    this.dispatchEvent(new Event("close"));
  }

  private _nextMessageId(): string {
    const request = this.requests[this._answered++];
    if (!request) throw new Error("There is no request to answer");
    return request.message_id;
  }

  private async _deliver(frame: object): Promise<void> {
    if (this.closed) throw new Error("The connection is closed");
    this.dispatchEvent(
      new MessageEvent("message", { data: JSON.stringify(frame) }),
    );
    // Let the client finish its work on this frame.
    for (let turn = 0; turn < 10; turn++) await Promise.resolve();
  }
}
