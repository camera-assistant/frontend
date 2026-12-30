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
  private _loading = false;
  private _changed = false;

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
    this._changed = false;
  }

  /**
   * Fetches the items again. While a fetch is under way, it fetches once more after it.
   */
  async load(): Promise<void> {
    // The server sends a change every few seconds, so requests must not pile up behind a slow one.
    this._changed = true;
    if (this._loading) return;
    this._loading = true;
    while (this._changed) {
      this._changed = false;
      await this._fetch();
    }
    this._loading = false;
  }

  private async _fetch(): Promise<void> {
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
