import "@home-assistant/webawesome/dist/components/button/button.js";
import "@home-assistant/webawesome/dist/components/icon/icon.js";
import type { Camera, RecordingPolicy } from "@camera-assistant/api";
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
import { errorText } from "../error-text";
import { buttonStyles } from "../form-styles";
import { iconSource } from "../icons";
import { localize } from "../localize";

/**
 * The settings: how each camera records.
 */
@customElement("ca-page-settings")
export class CaPageSettings extends LitElement {
  static override styles = [
    buttonStyles,
    css`
      ca-empty-state a {
        color: var(--primary-color);
      }
      wa-icon {
        width: 22px;
        height: 22px;
        font-size: 22px;
      }

      .card {
        max-width: 760px;
        box-sizing: border-box;
        margin: 0 auto;
        border: 1px solid var(--divider-color);
        border-radius: 12px;
        background: var(--card-background-color);
        overflow: hidden;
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
      li button {
        width: 100%;
        min-height: 64px;
        padding: 12px 16px;
        display: flex;
        align-items: center;
        gap: 14px;
        border: none;
        background: none;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: pointer;
      }
      li button:hover {
        background: var(--input-fill-color);
      }
      li button:focus-visible {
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
        display: block;
        font-size: 15px;
        overflow-wrap: anywhere;
      }
      .details {
        display: block;
        font-size: 13px;
      }

      @media (max-width: 700px) {
        h2 {
          padding: 8px 12px;
        }
        li button {
          padding: 10px 12px;
          gap: 12px;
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
        <button @click=${() => (this._cameraId = camera.id)}>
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

function recordingText({ mode, pre_roll }: RecordingPolicy): string {
  if (mode !== "events") return localize(`camera.recording_${mode}`);
  return pre_roll === 1
    ? localize("settings.recording_events_one")
    : localize("settings.recording_events", { seconds: pre_roll });
}

declare global {
  interface HTMLElementTagNameMap {
    "ca-page-settings": CaPageSettings;
  }
}
