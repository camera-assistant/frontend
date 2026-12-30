import "@home-assistant/webawesome/dist/components/button/button.js";
import "@home-assistant/webawesome/dist/components/icon/icon.js";
import type { Camera } from "@camera-assistant/api";
import {
  mdiAlertCircleOutline,
  mdiChevronRight,
  mdiPlus,
  mdiVideoOffOutline,
  mdiVideoOutline,
} from "@mdi/js";
import { LitElement, css, html, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { keyed } from "lit/directives/keyed.js";
import "../ca-camera-dialog";
import "../ca-empty-state";
import { CameraList } from "../camera-list";
import { errorText } from "../error-text";
import { buttonStyles } from "../form-styles";
import { iconSource } from "../icons";
import { localize } from "../localize";
import { replacePage } from "../navigate";

/**
 * The list of cameras, with the dialogs to add a camera and to edit one.
 */
@customElement("ca-page-cameras")
export class CaPageCameras extends LitElement {
  static override styles = [
    buttonStyles,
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
      ca-empty-state a {
        color: var(--primary-color);
      }
      wa-icon {
        width: 22px;
        height: 22px;
        font-size: 22px;
      }

      ul {
        width: 100%;
        max-width: 760px;
        box-sizing: border-box;
        margin: 0 auto 16px;
        padding: 0;
        border: 1px solid var(--divider-color);
        border-radius: 12px;
        background: var(--card-background-color);
        list-style: none;
        overflow: hidden;
      }
      li + li {
        border-top: 1px solid var(--divider-color);
      }
      li a {
        min-height: 64px;
        box-sizing: border-box;
        padding: 12px 16px;
        display: flex;
        align-items: center;
        gap: 14px;
        color: inherit;
        text-decoration: none;
      }
      li a:hover {
        background: var(--input-fill-color);
      }
      li a:focus-visible {
        outline: 2px solid var(--primary-color);
        outline-offset: -2px;
        border-radius: 12px;
      }
      .icon {
        flex: none;
        width: 40px;
        height: 40px;
        display: grid;
        place-items: center;
        border-radius: 50%;
        background: var(--input-fill-color);
      }
      .icon,
      .chevron,
      .details {
        color: var(--secondary-text-color);
      }
      .text {
        flex: 1;
        min-width: 0;
      }
      .name {
        font-size: 15px;
        overflow-wrap: anywhere;
      }
      .details {
        font-size: 13px;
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

      @media (max-width: 700px) {
        li a {
          padding: 10px 12px;
          gap: 12px;
        }
      }
    `,
  ];

  /** The id of the camera to open the dialog for. */
  @property() cameraId?: string;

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

    const camera = cameras.find(({ id }) => id === this.cameraId);
    if (this.cameraId && !camera) {
      return html`
        <ca-empty-state
          .icon=${mdiVideoOffOutline}
          .heading=${localize("camera.not_found_title")}
          .text=${localize("camera.not_found_text")}
        >
          <a href="cameras">${localize("camera.not_found_link")}</a>
        </ca-empty-state>
      `;
    }
    return html`
      ${
        cameras.length > 0
          ? html`
              <ul role="list" aria-label=${localize("nav.cameras")}>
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
      ${keyed(
        this.cameraId,
        camera || this._adding
          ? html`
              <ca-camera-dialog
                .camera=${camera}
                @ca-close=${() => this._closeDialog()}
              ></ca-camera-dialog>
            `
          : nothing,
      )}
    `;
  }

  private _renderCamera({ id, name, source, recording }: Camera) {
    return html`
      <li>
        <a href="cameras/${id}">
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

  private _closeDialog(): void {
    this._adding = false;
    if (this.cameraId) replacePage("/cameras");
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ca-page-cameras": CaPageCameras;
  }
}
