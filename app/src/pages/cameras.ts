import "@home-assistant/webawesome/dist/components/button/button.js";
import "@home-assistant/webawesome/dist/components/icon/icon.js";
import type { Camera } from "@camera-assistant/api";
import {
  mdiAlertCircleOutline,
  mdiChevronRight,
  mdiPlus,
  mdiVideoOutline,
} from "@mdi/js";
import { LitElement, css, html, nothing } from "lit";
import { customElement, state } from "lit/decorators.js";
import "../ca-camera-dialog";
import "../ca-empty-state";
import { CameraList } from "../camera-list";
import { cardStyles } from "../card-styles";
import { errorText } from "../error-text";
import { buttonStyles } from "../form-styles";
import { iconSource } from "../icons";
import { localize } from "../localize";

/**
 * The list of cameras, with the dialog to add one.
 */
@customElement("ca-page-cameras")
export class CaPageCameras extends LitElement {
  static override styles = [
    buttonStyles,
    cardStyles,
    css`
      :host {
        min-height: 100%;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
      }
      ca-empty-state {
        flex: 1;
      }
      /* The button floats, so it does not push the text up. */
      ca-empty-state:has(+ .add) {
        margin-bottom: -48px;
      }

      ul {
        padding: 0;
        list-style: none;
      }
      ul.card {
        margin-bottom: 16px;
      }
      li + li {
        border-top: 1px solid var(--divider-color);
      }

      .add {
        --wa-form-control-height: 48px;
        position: sticky;
        bottom: 0;
        align-self: flex-end;
        margin-top: auto;
      }
      .add::part(button) {
        padding: 0 20px 0 14px;
        box-shadow: 0 3px 8px rgba(0, 0, 0, 0.3);
      }
      .add wa-icon {
        margin-inline-end: 8px;
      }
    `,
  ];

  @state() private _adding = false;
  private readonly _list = new CameraList(this);

  protected override render() {
    const { cameras, error } = this._list;
    if (error) {
      return html`
        <ca-empty-state
          role="alert"
          .icon=${mdiAlertCircleOutline}
          .heading=${localize("cameras.failed_title")}
          .text=${errorText(error)}
        >
          <wa-button
            variant="brand"
            pill
            @click=${() => void this._list.load()}
          >
            ${localize("cameras.retry")}
          </wa-button>
        </ca-empty-state>
      `;
    }
    if (!cameras) return nothing;

    return html`
      ${
        cameras.length > 0
          ? html`
              <ul
                class="card"
                role="list"
                aria-label=${localize("nav.cameras")}
              >
                ${cameras.map((item) => this._renderCamera(item))}
              </ul>
            `
          : html`
              <ca-empty-state
                .icon=${mdiVideoOutline}
                .heading=${localize("cameras.empty_title")}
                .text=${localize("cameras.empty_text")}
              ></ca-empty-state>
            `
      }
      <wa-button
        class="add"
        variant="brand"
        pill
        @click=${() => (this._adding = true)}
      >
        <wa-icon slot="start" src=${iconSource(mdiPlus)}></wa-icon>
        ${localize("cameras.add")}
      </wa-button>
      ${
        this._adding
          ? html`
              <ca-camera-dialog
                @ca-close=${() => (this._adding = false)}
              ></ca-camera-dialog>
            `
          : nothing
      }
    `;
  }

  private _renderCamera({ id, name, source, recording }: Camera) {
    return html`
      <li>
        <a class="row" href="cameras/${id}">
          <span class="icon">
            <wa-icon src=${iconSource(mdiVideoOutline)}></wa-icon>
          </span>
          <div class="text">
            <div class="name">${name}</div>
            <div class="details">
              ${localize(`camera.source_${source}`)} ·
              ${localize(`camera.recording_${recording.mode}`)}
            </div>
          </div>
          <wa-icon class="chevron" src=${iconSource(mdiChevronRight)}></wa-icon>
        </a>
      </li>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ca-page-cameras": CaPageCameras;
  }
}
