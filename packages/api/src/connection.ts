import type { CommandArgs } from "./commands";
import { APIError, ConnectionError } from "./errors";
import type {
  Event as CameraEvent,
  Reply,
  Request,
  ServerInfo,
} from "./schema";

/**
 * The parts of the browser's `WebSocket` that the client uses.
 */
export type WebSocketConstructor = new (
  url: string,
) => Pick<WebSocket, "addEventListener" | "send" | "close">;

export interface ConnectionHandlers {
  /** The server's first frame arrived. */
  greeted: (info: ServerInfo) => void;
  /** The server sent a camera event. */
  event: (event: CameraEvent) => void;
  /** The connection closed, or could not be opened. Not called after `close()`. */
  lost: () => void;
}

interface PendingRequest {
  messageId: string;
  frame: string;
  resolve: (result: unknown) => void;
  reject: (error: Error) => void;
}

/**
 * One WebSocket connection to the server, from opening to closing. It never reopens.
 */
export class Connection {
  private readonly _socket: InstanceType<WebSocketConstructor>;
  private _greeted = false;
  private _closed = false;
  private _lastMessageId = 0;
  // The server allows one reply in flight: the first request is sent, the others wait.
  private _requests: PendingRequest[] = [];

  constructor(
    webSocket: WebSocketConstructor,
    url: string,
    private readonly _handlers: ConnectionHandlers,
  ) {
    this._socket = new webSocket(url);
    this._socket.addEventListener("message", (message) => {
      if (!this._closed) this._receive(message.data as string);
    });
    this._socket.addEventListener("close", () => {
      if (this._closed) return;
      this._end();
      this._handlers.lost();
    });
  }

  /**
   * Sends a command after the replies to all earlier ones, and returns its result.
   *
   * Rejects with an `APIError` when the server refuses it, and with a `ConnectionError` when the
   * connection closes first.
   */
  request<C extends Request["command"]>(
    command: C,
    args: CommandArgs<C>,
  ): Promise<unknown> {
    if (this._closed) return Promise.reject(new ConnectionError());
    const messageId = String(++this._lastMessageId);
    const frame = JSON.stringify({ message_id: messageId, command, args });
    return new Promise((resolve, reject) => {
      this._requests.push({ messageId, frame, resolve, reject });
      if (this._requests.length === 1) this._socket.send(frame);
    });
  }

  /**
   * Closes the connection and rejects the commands that have no reply yet.
   */
  close(): void {
    if (this._closed) return;
    this._end();
    this._socket.close();
  }

  private _receive(data: string): void {
    const frame = JSON.parse(data) as ServerInfo | CameraEvent | Reply;
    if (!this._greeted) {
      this._greeted = true;
      this._handlers.greeted(frame as ServerInfo);
    } else if ("event" in frame) {
      this._handlers.event(frame);
    } else {
      this._settle(frame as Reply);
    }
  }

  private _settle(reply: Reply): void {
    const request = this._requests[0];
    if (reply.message_id !== request?.messageId) return;
    this._requests.shift();
    if (this._requests[0]) this._socket.send(this._requests[0].frame);

    if ("error_code" in reply) {
      request.reject(new APIError(reply.error_code, reply.details));
    } else {
      // The server's empty object means that there is no result.
      request.resolve(isEmptyObject(reply.result) ? undefined : reply.result);
    }
  }

  private _end(): void {
    this._closed = true;
    const requests = this._requests;
    this._requests = [];
    for (const { reject } of requests) reject(new ConnectionError());
  }
}

function isEmptyObject(value: unknown): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).length === 0
  );
}
