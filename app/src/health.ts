import { APIError, type HealthItem } from "@camera-assistant/api";
import { ContextConsumer } from "@lit/context";
import type { ReactiveController, ReactiveControllerHost } from "lit";
import { clientContext } from "./client-context";

/**
 * Keeps the health of the server up to date for an element, and renders the element after each
 * change.
 */
export class Health implements ReactiveController {
  /** The items in the server's order, or `undefined` until the server has sent them. */
  items?: HealthItem[];
  /** Why the server did not send the items. */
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
      client.onEvent(({ event }) => {
        if (event === "health_changed") void this.load();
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
   * Fetches the items again.
   */
  async load(): Promise<void> {
    try {
      this.items = await this._context.value!.command("health/get");
      this.error = undefined;
    } catch (error) {
      // After a lost connection the items are fetched again on the next one.
      if (!(error instanceof APIError)) return;
      this.error = error;
    }
    this._host.requestUpdate();
  }
}
