import "@home-assistant/webawesome/dist/components/button/button.js";
import "@home-assistant/webawesome/dist/components/dialog/dialog.js";
import type WaDialog from "@home-assistant/webawesome/dist/components/dialog/dialog.js";
import "@home-assistant/webawesome/dist/components/input/input.js";
import type WaInput from "@home-assistant/webawesome/dist/components/input/input.js";
import type {
  Camera,
  CameraAssistantClient,
  RecordingMode,
} from "@camera-assistant/api";
import { consume } from "@lit/context";
import { LitElement, css, html, nothing } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { clientContext } from "./client-context";
import { errorText } from "./error-text";
import { buttonStyles, dialogStyles, fieldStyles } from "./form-styles";
import { localize } from "./localize";

const MODES: RecordingMode[] = ["continuous", "events", "off"];

/**
 * The dialog to choose when a camera records, and how long before an event. It opens by itself, and
 * sends the changes to the server.
 *
 * @fires ca-close - The dialog is closed. Remove the element.
 */
@customElement("ca-recording-dialog")
export class CaRecordingDialog extends LitElement {
  static override styles = [
    fieldStyles,
    buttonStyles,
    dialogStyles,
    css`
      wa-dialog::part(body) {
        padding-top: 6px;
      }
      .camera {
        margin-bottom: 12px;
        overflow-wrap: anywhere;
      }
      .camera,
      small {
        color: var(--secondary-text-color);
        font-size: 13px;
      }

      fieldset {
        margin: 0 0 10px;
        padding: 0;
        border: none;
      }
      label {
        min-height: 52px;
        box-sizing: border-box;
        padding: 6px 0;
        display: flex;
        align-items: center;
        gap: 12px;
        font-size: 15px;
      }
      small {
        display: block;
      }
      [type="radio"] {
        flex: none;
        width: 20px;
        height: 20px;
        box-sizing: border-box;
        margin: 0;
        padding: 3px;
        border: 2px solid var(--secondary-text-color);
        border-radius: 50%;
        appearance: none;
      }
      [type="radio"]:checked {
        border-color: var(--primary-color);
        background: var(--primary-color) content-box;
      }
      [type="radio"]:focus-visible {
        outline: 2px solid var(--primary-color);
        outline-offset: 2px;
      }
      /* High contrast mode removes the background, and with it the dot. */
      @media (forced-colors: active) {
        [type="radio"] {
          appearance: auto;
        }
      }
      .hint {
        margin: 0 12px 12px;
        font-size: 12px;
      }
    `,
  ];

  /** The camera to change. */
  @property({ attribute: false }) camera!: Camera;

  @consume({ context: clientContext })
  private readonly _client!: CameraAssistantClient;

  /** What the user chose, or `undefined` until then. */
  @state() private _choice?: RecordingMode;
  @state() private _busy = false;
  /** The number of seconds cannot be right. */
  @state() private _invalid = false;
  /** Why the last command failed. */
  @state() private _error?: unknown;
  @query("wa-dialog") private readonly _dialog!: WaDialog;
  @query("wa-input") private readonly _seconds!: WaInput;

  protected override firstUpdated(): void {
    void this._open();
  }

  protected override render() {
    return html`
      <wa-dialog
        label=${localize("recording.title")}
        @wa-after-hide=${() => this._dispatchClose()}
      >
        <p class="camera">${this.camera.name}</p>
        ${this._renderForm()}
        <div role="alert">
          ${this._error ? html`<p class="error">${errorText(this._error)}</p>` : nothing}
          <span class="visually-hidden"
            >${this._invalid ? localize("recording.pre_roll_invalid") : ""}</span
          >
        </div>
        <div slot="footer" class="actions">${this._renderActions()}</div>
      </wa-dialog>
    `;
  }

  private get _mode(): RecordingMode {
    return this._choice ?? this.camera.recording.mode;
  }

  private _renderForm() {
    const { source, recording } = this.camera;
    const invalid = this._invalid && localize("recording.pre_roll_invalid");
    return html`
      <form
        id="recording"
        novalidate
        @submit=${(event: SubmitEvent) => void this._submit(event)}
        @input=${() => this._recheck()}
      >
        <fieldset aria-label=${localize("recording.title")}>
          ${MODES.map((mode) => this._renderMode(mode))}
        </fieldset>
        <div role="status">
          ${
            source === "rtsp" && this._mode === "events"
              ? html`
                  <p class="note hint">${localize("recording.rtsp_events")}</p>
                `
              : nothing
          }
        </div>
        <div class="seconds" ?hidden=${this._mode === "off"}>
          <wa-input
            inputmode="numeric"
            label=${localize("recording.pre_roll")}
            value=${recording.pre_roll}
            hint=${invalid || localize("recording.pre_roll_hint")}
            custom-error=${invalid || nothing}
            autocomplete="off"
          ></wa-input>
        </div>
      </form>
    `;
  }

  private _renderMode(mode: RecordingMode) {
    const chosen = mode === this._mode;
    return html`
      <label>
        <input
          type="radio"
          name="mode"
          value=${mode}
          .checked=${chosen}
          ?autofocus=${chosen}
          @input=${() => (this._choice = mode)}
        />
        <span>
          ${localize(`camera.recording_${mode}`)}
          <small>${localize(`recording.${mode}`)}</small>
        </span>
      </label>
    `;
  }

  private _renderActions() {
    return html`
      <wa-button
        appearance="plain"
        variant="brand"
        pill
        @click=${() => (this._dialog.open = false)}
      >
        ${localize("camera.cancel")}
      </wa-button>
      <wa-button
        type="submit"
        form="recording"
        variant="brand"
        pill
        ?loading=${this._busy}
      >
        ${localize("camera.save")}
      </wa-button>
    `;
  }

  private async _open(): Promise<void> {
    // wa-dialog gives the focus to a field only when it opens after its first update.
    await this._dialog.updateComplete;
    this._dialog.open = true;
  }

  private _dispatchClose(): void {
    this.dispatchEvent(new CustomEvent("ca-close"));
  }

  private async _submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (this._busy) return;
    this._invalid = !this._isValid();
    if (this._invalid) {
      this._seconds.focus();
      return;
    }
    const { id, recording } = this.camera;
    const mode = this._mode;
    const pre_roll =
      mode === "off" ? recording.pre_roll : Number(this._seconds.value);
    this._busy = true;
    this._error = undefined;
    try {
      await this._client.command("cameras/update", {
        id,
        recording: { ...recording, mode, pre_roll },
      });
      // It stays busy, so nothing is sent again while the dialog closes.
      this._dialog.open = false;
    } catch (error) {
      this._error = error;
      this._busy = false;
    }
  }

  private _recheck(): void {
    if (this._invalid) this._invalid = !this._isValid();
  }

  private _isValid(): boolean {
    // Off hides the number of seconds and leaves it as it was.
    return (
      this._mode === "off" || /^\s*\d+\s*$/.test(this._seconds.value ?? "")
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ca-recording-dialog": CaRecordingDialog;
  }
}
