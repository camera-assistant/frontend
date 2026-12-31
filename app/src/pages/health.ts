import "@home-assistant/webawesome/dist/components/button/button.js";
import "@home-assistant/webawesome/dist/components/icon/icon.js";
import type {
  CameraAssistantClient,
  HealthItem,
  HealthState,
} from "@camera-assistant/api";
import { consume } from "@lit/context";
import {
  mdiAlertCircleOutline,
  mdiAlertOutline,
  mdiCheckCircleOutline,
} from "@mdi/js";
import { LitElement, css, html, nothing } from "lit";
import { customElement } from "lit/decorators.js";
import { ifDefined } from "lit/directives/if-defined.js";
import "../ca-empty-state";
import { clientContext } from "../client-context";
import { formatDuration } from "../datetime";
import { errorText } from "../error-text";
import { buttonStyles } from "../form-styles";
import { Health } from "../health";
import { iconSource } from "../icons";
import { localize } from "../localize";

const STATE_ICONS: Record<HealthState, string> = {
  ok: mdiCheckCircleOutline,
  warning: mdiAlertOutline,
  error: mdiAlertCircleOutline,
};

/**
 * The health of the server: whether everything works, what does not, and the server's version and
 * uptime.
 */
@customElement("ca-page-health")
export class CaPageHealth extends LitElement {
  static override styles = [
    buttonStyles,
    css`
      :host {
        min-height: 100%;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      ca-empty-state {
        flex: 1;
      }
      wa-icon {
        flex: none;
        width: 22px;
        height: 22px;
        font-size: 22px;
      }
      .ok {
        color: var(--success-color);
      }
      .warning {
        color: var(--warning-color);
      }
      .error {
        color: var(--error-color);
      }

      .card {
        width: 100%;
        max-width: 760px;
        box-sizing: border-box;
        margin: 0 auto;
        border: 1px solid var(--divider-color);
        border-radius: 12px;
        background: var(--card-background-color);
      }
      .summary,
      li {
        padding: 12px 16px;
        display: flex;
        align-items: center;
        gap: 14px;
        font-size: 15px;
      }
      .summary {
        min-height: 64px;
      }

      ul {
        padding: 0;
        list-style: none;
      }
      li + li {
        border-top: 1px solid var(--divider-color);
      }
      .message {
        min-width: 0;
        overflow-wrap: anywhere;
      }

      .server {
        padding: 12px 16px;
      }
      h2 {
        margin: 0 0 8px;
        font-size: 15px;
        font-weight: 500;
      }
      dl {
        margin: 0;
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 4px 16px;
      }
      dt {
        color: var(--secondary-text-color);
      }
      dd {
        min-width: 0;
        margin: 0;
        overflow-wrap: anywhere;
      }
    `,
  ];

  @consume({ context: clientContext })
  private readonly _client!: CameraAssistantClient;
  private readonly _health = new Health(this);

  protected override render() {
    const { items, error } = this._health;
    if (error) {
      return html`
        <ca-empty-state
          role="alert"
          .icon=${mdiAlertCircleOutline}
          .heading=${localize("health.failed_title")}
          .text=${errorText(error)}
        >
          <wa-button
            variant="brand"
            pill
            @click=${() => void this._health.load()}
          >
            ${localize("health.retry")}
          </wa-button>
        </ca-empty-state>
      `;
    }
    // The server's list is empty until it has taken its first sample.
    return items?.length ? this._renderHealth(items) : nothing;
  }

  private _renderHealth(items: HealthItem[]) {
    const problems = (["error", "warning"] as const).flatMap((state) =>
      items
        .filter((item) => item.state === state)
        .map(({ message }) => ({ state, message })),
    );
    const state = problems[0]?.state ?? "ok";
    const uptime = items.find(({ key }) => key === "process.main")?.numbers?.[
      "uptime_seconds"
    ];
    return html`
      <div class="card summary" role="status">
        ${this._renderIcon(state)} ${localize(`health.${state}`)}
      </div>
      ${
        problems.length > 0
          ? html`
              <ul
                class="card"
                role="list"
                aria-label=${localize("health.problems")}
              >
                ${problems.map(
                  (item) => html`
                    <li>
                      ${this._renderIcon(
                        item.state,
                        localize(`health.state_${item.state}`),
                      )}
                      <span class="message">${item.message}</span>
                    </li>
                  `,
                )}
              </ul>
            `
          : nothing
      }
      <section class="card server">
        <h2>${localize("health.server")}</h2>
        <dl>
          <dt>${localize("health.version")}</dt>
          <dd>${this._client.serverInfo?.server_version}</dd>
          ${
            uptime === undefined
              ? nothing
              : html`
                  <dt>${localize("health.uptime")}</dt>
                  <dd>${formatDuration(uptime)}</dd>
                `
          }
        </dl>
      </section>
    `;
  }

  private _renderIcon(state: HealthState, label?: string) {
    return html`
      <wa-icon
        class=${state}
        src=${iconSource(STATE_ICONS[state])}
        label=${ifDefined(label)}
      ></wa-icon>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ca-page-health": CaPageHealth;
  }
}
