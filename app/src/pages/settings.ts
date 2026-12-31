import "@home-assistant/webawesome/dist/components/button/button.js";
import "@home-assistant/webawesome/dist/components/icon/icon.js";
import type { Camera } from "@camera-assistant/api";
import {
  mdiAlertCircleOutline,
  mdiChevronRight,
  mdiVideoOutline,
} from "@mdi/js";
import { LitElement, css, html, nothing } from "lit";
import { customElement, state } from "lit/decorators.js";
import "../ca-empty-state";
import "../ca-recording-dialog";
import { CameraList } from "../camera-list";
import { cardStyles } from "../card-styles";
import { errorText } from "../error-text";
import { buttonStyles } from "../form-styles";
import { iconSource } from "../icons";
import { localize } from "../localize";
import { recordingText } from "../recording-text";

/**
 * The settings: how each camera records.
 */
@customElement("ca-page-settings")
export class CaPageSettings extends LitElement {
  static override styles = [
    buttonStyles,
    cardStyles,
    css`
      ca-empty-state a {
        color: var(--primary-color);
      }

      h2 {
        min-height: 52px;
        box-sizing: border-box;
        margin: 0;
        padding: 8px 16px;
        display: flex;
        align-items: center;
        font-size: 16px;
        font-weight: 500;
      }
      ul {
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li {
        border-top: 1px solid var(--divider-color);
      }

      @media (max-width: 700px) {
        h2 {
          padding: 8px 12px;
        }
      }
    `,
  ];

  /** The id of the camera that the dialog is open for. */
  @state() private _cameraId?: string;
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
    if (cameras.length === 0) {
      return html`
        <ca-empty-state
          .icon=${mdiVideoOutline}
          .heading=${localize("cameras.empty_title")}
          .text=${localize("settings.no_cameras")}
        >
          <a href="cameras">${localize("camera.not_found_link")}</a>
        </ca-empty-state>
      `;
    }
    const camera = cameras.find(({ id }) => id === this._cameraId);
    return html`
      <section class="card">
        <h2>${localize("settings.recording")}</h2>
        <ul role="list">
          ${cameras.map((camera) => this._renderCamera(camera))}
        </ul>
      </section>
      ${
        camera
          ? html`
              <ca-recording-dialog
                .camera=${camera}
                @ca-close=${() => (this._cameraId = undefined)}
              ></ca-recording-dialog>
            `
          : nothing
      }
    `;
  }

  private _renderCamera(camera: Camera) {
    return html`
      <li>
        <button class="row" @click=${() => (this._cameraId = camera.id)}>
          <span class="icon">
            <wa-icon src=${iconSource(mdiVideoOutline)}></wa-icon>
          </span>
          <span class="text">
            <span class="name">${camera.name}</span>
            <span class="details">${recordingText(camera.recording)}</span>
          </span>
          <wa-icon class="chevron" src=${iconSource(mdiChevronRight)}></wa-icon>
        </button>
      </li>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ca-page-settings": CaPageSettings;
  }
}
