import { APIError, type Camera } from "@camera-assistant/api";
import { ContextConsumer } from "@lit/context";
import type { ReactiveController, ReactiveControllerHost } from "lit";
import { clientContext } from "./client-context";

/**
 * Keeps the list of cameras up to date for an element, and renders the element after each change.
 */
export class CameraList implements ReactiveController {
  /** The cameras by name, or `undefined` until the server has sent them. */
  cameras?: Camera[];
  /** Why the server did not send the cameras. */
  error?: APIError;
  private readonly _context: ContextConsumer<
    typeof clientContext,
    ReactiveControllerHost & HTMLElement
  >;
  private _unsubscribe: (() => void)[] = [];

  constructor(private readonly _host: ReactiveControllerHost & HTMLElement) {
    this._context = new ContextConsumer(_host, { context: clientContext });
    _host.addController(this);
  }

  hostConnected(): void {
    const client = this._context.value!;
    this._unsubscribe = [
      client.onEvent((event) => {
        if (event.event.startsWith("camera_")) void this.load();
      }),
      client.onStateChange((state) => {
        if (state === "connected") void this.load();
      }),
    ];
    void this.load();
  }

  hostDisconnected(): void {
    for (const unsubscribe of this._unsubscribe) unsubscribe();
  }

  /**
   * Fetches the cameras again.
   */
  async load(): Promise<void> {
    try {
      const cameras = await this._context.value!.command("cameras/list");
      this.cameras = cameras.sort((a, b) => a.name.localeCompare(b.name));
      this.error = undefined;
    } catch (error) {
      // After a lost connection the cameras are fetched again on the next one.
      if (!(error instanceof APIError)) return;
      this.error = error;
    }
    this._host.requestUpdate();
  }
}
