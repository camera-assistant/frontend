import "@home-assistant/webawesome/dist/components/button/button.js";
import "@home-assistant/webawesome/dist/components/icon/icon.js";
import type { Camera } from "@camera-assistant/api";
import {
  mdiAlertCircleOutline,
  mdiArrowLeft,
  mdiChevronRight,
  mdiPencilOutline,
  mdiVideoOffOutline,
  mdiVideoOutline,
} from "@mdi/js";
import { LitElement, css, html, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import "../ca-camera-dialog";
import "../ca-empty-state";
import "../ca-recording-dialog";
import { CameraList } from "../camera-list";
import { cardStyles } from "../card-styles";
import { errorText } from "../error-text";
import { buttonStyles } from "../form-styles";
import { iconSource } from "../icons";
import { localize } from "../localize";
import { replacePage } from "../navigate";
import { recordingText } from "../recording-text";

/**
 * One camera: its name, how it records, and the dialogs to change them.
 */
@customElement("ca-page-camera")
export class CaPageCamera extends LitElement {
  static override styles = [
    buttonStyles,
    cardStyles,
    css`
      ca-empty-state a {
        color: var(--primary-color);
      }

      header {
        max-width: 760px;
        min-height: 40px;
        margin: 0 auto 16px;
        display: flex;
        align-items: center;
        gap: 12px;
      }
      /* Larger than its icon, which lines up with the card. */
      .back {
        flex: none;
        width: 40px;
        height: 40px;
        margin: 0 -9px;
        display: grid;
        place-items: center;
        border-radius: 50%;
        color: inherit;
      }
      .back:hover {
        background: var(--input-fill-color);
      }
      .back:focus-visible {
        outline: 2px solid var(--primary-color);
        outline-offset: -2px;
      }
      h1 {
        margin: 0;
        font-size: 20px;
        font-weight: 400;
        line-height: 1.25;
        overflow-wrap: anywhere;
      }
      .edit {
        flex: none;
      }
      .edit wa-icon {
        width: 18px;
        height: 18px;
        margin-inline-end: 6px;
        font-size: 18px;
      }

      @media (max-width: 700px) {
        header {
          margin-bottom: 12px;
          gap: 8px;
        }
        .edit {
          --wa-form-control-padding-inline: 8px;
        }
      }
    `,
  ];

  /** The id of the camera to show. */
  @property() cameraId = "";

  /** The dialog that is open. */
  @state() private _dialog?: "camera" | "recording";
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
    if (!camera) {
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
      ${this._renderHead(camera)} ${this._renderRecording(camera)}
      ${this._renderDialog(camera)}
    `;
  }

  private _renderHead({ name, source }: Camera) {
    return html`
      <header>
        <a
          class="back"
          href="cameras"
          aria-label=${localize("camera.not_found_link")}
        >
          <wa-icon src=${iconSource(mdiArrowLeft)}></wa-icon>
        </a>
        <div class="text">
          <h1>${name}</h1>
          <div class="details">${localize(`camera.source_${source}`)}</div>
        </div>
        <wa-button
          class="edit"
          appearance="plain"
          variant="brand"
          pill
          @click=${() => (this._dialog = "camera")}
        >
          <wa-icon slot="start" src=${iconSource(mdiPencilOutline)}></wa-icon>
          ${localize("camera.edit")}
        </wa-button>
      </header>
    `;
  }

  private _renderRecording(camera: Camera) {
    const [title, details] = recordingState(camera);
    return html`
      <div class="card">
        <button class="row" @click=${() => (this._dialog = "recording")}>
          <span class="icon">
            <wa-icon src=${iconSource(mdiVideoOutline)}></wa-icon>
          </span>
          <span class="text">
            <span class="name">${title}</span>
            <span class="details">${details}</span>
          </span>
          <wa-icon class="chevron" src=${iconSource(mdiChevronRight)}></wa-icon>
        </button>
      </div>
    `;
  }

  private _renderDialog(camera: Camera) {
    switch (this._dialog) {
      case "camera":
        return html`
          <ca-camera-dialog
            .camera=${camera}
            @ca-removed=${() => this._openList()}
            @ca-close=${() => this._closeDialog()}
          ></ca-camera-dialog>
        `;
      case "recording":
        return html`
          <ca-recording-dialog
            .camera=${camera}
            @ca-close=${() => this._closeDialog()}
          ></ca-recording-dialog>
        `;
      default:
        return nothing;
    }
  }

  private _closeDialog(): void {
    this._dialog = undefined;
  }

  private _openList(): void {
    // The user can have opened another page while the server removed the camera.
    if (this.isConnected) replacePage("/cameras");
  }
}

/**
 * Returns the title and the details of the recording row. The server does not report whether a
 * camera records at this moment, so they say how the camera is set.
 */
function recordingState({
  enabled,
  recording,
}: Camera): [title: string, details: string] {
  if (recording.mode === "off") {
    return [
      localize("camera.recording_off_title"),
      localize("camera.recording_off_text"),
    ];
  }
  if (!enabled) {
    return [localize("camera.not_recording"), localize("camera.disabled")];
  }
  return [localize("settings.recording"), recordingText(recording)];
}

declare global {
  interface HTMLElementTagNameMap {
    "ca-page-camera": CaPageCamera;
  }
}
