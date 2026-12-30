import "@home-assistant/webawesome/dist/components/button/button.js";
import "@home-assistant/webawesome/dist/components/dialog/dialog.js";
import type WaDialog from "@home-assistant/webawesome/dist/components/dialog/dialog.js";
import "@home-assistant/webawesome/dist/components/input/input.js";
import type WaInput from "@home-assistant/webawesome/dist/components/input/input.js";
import type {
  Camera,
  CameraAssistantClient,
  CameraCredentials,
  CameraInput,
  RecordingPolicy,
} from "@camera-assistant/api";
import { consume } from "@lit/context";
import { LitElement, css, html, nothing, type PropertyValues } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { clientContext } from "./client-context";
import { errorText } from "./error-text";
import { buttonStyles, fieldStyles } from "./form-styles";
import { localize } from "./localize";

/**
 * How a new camera records until its settings are changed. The pre-roll is in seconds.
 */
const NEW_CAMERA_RECORDING: RecordingPolicy = {
  mode: "continuous",
  streams: ["main"],
  pre_roll: 5,
};

type Field = "name" | "main" | "sub" | "username" | "password";
type FieldErrors = Partial<Record<Field, string>>;

// The form, or the question to confirm one of the two removals.
type Step = "form" | "remove" | "forget";

// The server puts this in place of the path and the query of a stream address.
const MASK = "****";

/**
 * The dialog to add an RTSP camera, or to edit or remove a camera. It opens by itself, and sends
 * the changes to the server. A camera of Home Assistant is only shown.
 *
 * @fires ca-close - The dialog is closed. Remove the element.
 */
@customElement("ca-camera-dialog")
export class CaCameraDialog extends LitElement {
  static override styles = [
    fieldStyles,
    buttonStyles,
    css`
      wa-dialog {
        --width: 520px;
        --spacing: 24px;
      }
      wa-dialog::part(dialog) {
        border-radius: 24px;
      }
      wa-dialog::part(header) {
        padding: 22px 24px 0;
      }
      wa-dialog::part(title) {
        font-size: 20px;
        font-weight: 400;
        line-height: 1.45;
      }
      wa-dialog::part(close-button) {
        display: none;
      }
      wa-dialog::part(body) {
        padding: 16px 24px 4px;
      }
      wa-dialog::part(footer) {
        padding: 0 24px 16px;
      }

      .credentials {
        display: flex;
        gap: 12px;
      }
      .credentials wa-input {
        flex: 1;
      }
      p {
        margin: 0 0 16px;
      }
      p:focus {
        outline: none;
      }
      .note {
        color: var(--secondary-text-color);
      }
      .error {
        color: var(--error-color);
        font-size: 13px;
      }
      .visually-hidden {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
      }
      .forget {
        margin: -6px 0 12px -4px;
      }
      .actions {
        flex: 1;
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 8px;
      }
      .remove {
        margin-inline-end: auto;
      }

      @media (max-width: 700px) {
        wa-dialog {
          --backdrop-color: transparent;
        }
        /* The whole page below the top bar of the app. */
        wa-dialog::part(dialog) {
          width: 100%;
          max-width: none;
          height: calc(100% - 56px);
          max-height: none;
          margin: 56px 0 0;
          border-radius: 0;
          box-shadow: none;
        }
        wa-dialog::part(header) {
          padding: 16px 14px 0;
        }
        wa-dialog::part(body) {
          padding: 16px 14px 4px;
        }
        wa-dialog::part(footer) {
          padding: 0 14px 16px;
        }
        .credentials {
          display: block;
        }
      }
    `,
  ];

  /** The camera to edit. Without it the dialog adds one. */
  @property({ attribute: false }) camera?: Camera;

  @consume({ context: clientContext })
  private readonly _client!: CameraAssistantClient;

  @state() private _step: Step = "form";
  @state() private _busy = false;
  @state() private _errors: FieldErrors = {};
  /** Why the last command failed. */
  @state() private _error?: unknown;
  /** The saved user name and password are removed. */
  @state() private _forgotten = false;
  @query("wa-dialog") private readonly _dialog!: WaDialog;

  protected override firstUpdated(): void {
    void this._open();
  }

  protected override updated(changed: PropertyValues): void {
    // The button that had the focus is gone.
    if (changed.get("_step")) {
      this._focus(this._step === "form" ? "[autofocus]" : ".question");
    }
  }

  protected override render() {
    return html`
      <wa-dialog
        label=${this._title()}
        @wa-after-hide=${() => this._dispatchClose()}
      >
        ${this._renderForm()}
        ${this._step === "form" ? nothing : this._renderQuestion()}
        <div role="alert">
          ${this._error ? html`<p class="error">${errorText(this._error)}</p>` : nothing}
          <span class="visually-hidden"
            >${Object.values(this._errors).join(" ")}</span
          >
        </div>
        <div slot="footer" class="actions">${this._renderActions()}</div>
      </wa-dialog>
    `;
  }

  private _title(): string {
    if (this._step === "remove") return localize("camera.remove");
    if (this._step === "forget") return localize("camera.forget");
    if (!this.camera) return localize("camera.add_title");
    return localize(this._editable ? "camera.edit_title" : "camera.view_title");
  }

  private get _editable(): boolean {
    return this.camera?.owner !== "home_assistant";
  }

  private _renderForm() {
    const { camera } = this;
    return html`
      <form
        id="camera"
        novalidate
        ?hidden=${this._step !== "form"}
        @submit=${(event: SubmitEvent) => void this._submit(event)}
        @input=${() => this._recheck()}
      >
        ${
          this._editable
            ? nothing
            : html`<p class="note">${localize("camera.home_assistant")}</p>`
        }
        <wa-input
          name="name"
          label=${localize("camera.name")}
          value=${camera?.name ?? ""}
          hint=${this._errors.name ?? ""}
          custom-error=${this._errors.name ?? nothing}
          autocomplete="off"
          ?autofocus=${this._editable}
          ?readonly=${!this._editable}
          required
        ></wa-input>
        ${
          camera?.source === "matter"
            ? html`
                <wa-input
                  label=${localize("camera.node_id")}
                  value=${camera.streams.node_id}
                  readonly
                ></wa-input>
              `
            : this._renderStreams(camera?.streams)
        }
      </form>
    `;
  }

  private _renderStreams(saved?: { main: string; sub?: string | null }) {
    const main = saved?.main ?? "";
    const sub = saved?.sub ?? "";
    const hint = (address: string, otherwise: string) =>
      this._editable && address.includes(MASK)
        ? localize("camera.address_masked")
        : otherwise;
    return html`
      <wa-input
        name="main"
        inputmode="url"
        label=${localize("camera.main")}
        value=${main}
        hint=${this._errors.main ?? hint(main, "")}
        custom-error=${this._errors.main ?? nothing}
        autocomplete="off"
        autocapitalize="none"
        autocorrect="off"
        spellcheck="false"
        ?readonly=${!this._editable}
        required
      ></wa-input>
      ${
        this._editable || sub
          ? html`
              <wa-input
                name="sub"
                inputmode="url"
                label=${localize("camera.sub")}
                value=${sub}
                hint=${this._errors.sub ?? hint(sub, localize("camera.sub_hint"))}
                custom-error=${this._errors.sub ?? nothing}
                autocomplete="off"
                autocapitalize="none"
                autocorrect="off"
                spellcheck="false"
                ?readonly=${!this._editable}
              ></wa-input>
            `
          : nothing
      }
      ${this._editable ? this._renderCredentials(Boolean(saved)) : nothing}
    `;
  }

  private _renderCredentials(saved: boolean) {
    const hint =
      saved && !this._forgotten ? localize("camera.credentials_hint") : "";
    return html`
      <div class="credentials">
        <wa-input
          name="username"
          label=${localize("camera.username")}
          hint=${this._errors.username ?? hint}
          custom-error=${this._errors.username ?? nothing}
          autocomplete="off"
          autocapitalize="none"
          autocorrect="off"
          spellcheck="false"
        ></wa-input>
        <wa-input
          name="password"
          type="password"
          label=${localize("camera.password")}
          hint=${this._errors.password ?? hint}
          custom-error=${this._errors.password ?? nothing}
          autocomplete="new-password"
        ></wa-input>
      </div>
      ${
        saved && !this._forgotten
          ? html`
              <wa-button
                class="forget"
                appearance="plain"
                variant="brand"
                pill
                @click=${() => this._show("forget")}
              >
                ${localize("camera.forget")}
              </wa-button>
            `
          : nothing
      }
      <div role="status">
        ${
          this._forgotten
            ? html`<p class="note">${localize("camera.forgotten")}</p>`
            : nothing
        }
      </div>
    `;
  }

  private _renderQuestion() {
    const name = this.camera?.name ?? "";
    return html`
      <p class="question" tabindex="-1">
        ${localize(
          this._step === "remove"
            ? "camera.remove_question"
            : "camera.forget_question",
          { name },
        )}
      </p>
    `;
  }

  private _renderActions() {
    if (this._step !== "form") {
      return html`
        <wa-button
          appearance="plain"
          variant="brand"
          pill
          @click=${() => this._show("form")}
        >
          ${localize("camera.cancel")}
        </wa-button>
        <wa-button
          class="confirm"
          variant="danger"
          pill
          ?loading=${this._busy}
          @click=${() => void (this._step === "remove" ? this._remove() : this._forget())}
        >
          ${localize("camera.confirm")}
        </wa-button>
      `;
    }
    return html`
      ${
        this.camera && this._editable
          ? html`
              <wa-button
                class="remove"
                appearance="plain"
                variant="danger"
                pill
                @click=${() => this._show("remove")}
              >
                ${localize("camera.remove")}
              </wa-button>
            `
          : nothing
      }
      <wa-button
        class="close"
        appearance="plain"
        variant="brand"
        pill
        @click=${() => (this._dialog.open = false)}
      >
        ${localize(this._editable ? "camera.cancel" : "camera.close")}
      </wa-button>
      ${
        this._editable
          ? html`
              <wa-button
                type="submit"
                form="camera"
                variant="brand"
                pill
                ?loading=${this._busy}
              >
                ${localize(this.camera ? "camera.save" : "camera.add")}
              </wa-button>
            `
          : nothing
      }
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

  private _show(step: Step): void {
    this._step = step;
    this._error = undefined;
  }

  private _focus(selector: string): void {
    this.renderRoot.querySelector<HTMLElement>(selector)?.focus();
  }

  private async _submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    this._errors = this._check();
    if (Object.keys(this._errors).length > 0) {
      await this.updateComplete;
      this._focus("[custom-error]");
      return;
    }
    const camera = this._input();
    const credentials = this._credentials();
    const id = this.camera?.id;
    const saved = await this._run(() =>
      id
        ? this._client.command("cameras/update", { id, camera, credentials })
        : this._client.command("cameras/add", { camera, credentials }),
    );
    if (saved) this._dialog.open = false;
  }

  private async _remove(): Promise<void> {
    const id = this.camera!.id;
    const removed = await this._run(() =>
      this._client.command("cameras/remove", { id }),
    );
    // A dialog that the user closed meanwhile is off the page already.
    if (!removed || !this.isConnected) return;
    // Close before the list shows that the camera is gone.
    this._dispatchClose();
  }

  private async _forget(): Promise<void> {
    const id = this.camera!.id;
    const forgotten = await this._run(() =>
      this._client.command("cameras/update", { id, clear_credentials: "yes" }),
    );
    if (!forgotten) return;
    this._busy = false;
    this._forgotten = true;
    this._show("form");
  }

  /**
   * Runs a command and returns whether it succeeded. After a success the dialog stays busy, so
   * nothing is sent again while it closes.
   */
  private async _run(command: () => Promise<unknown>): Promise<boolean> {
    if (this._busy) return false;
    this._busy = true;
    this._error = undefined;
    try {
      await command();
      return true;
    } catch (error) {
      this._error = error;
      this._busy = false;
      return false;
    }
  }

  private _recheck(): void {
    if (Object.keys(this._errors).length > 0) this._errors = this._check();
  }

  private _check(): FieldErrors {
    const errors: FieldErrors = {};
    if (!this._text("name")) errors.name = localize("camera.name_required");
    if (this.camera?.source === "matter") return errors;

    const main = this._text("main");
    const mainError = main
      ? checkAddress(main)
      : localize("camera.main_required");
    if (mainError) errors.main = mainError;
    const sub = this._text("sub");
    const subError = sub && checkAddress(sub);
    if (subError) errors.sub = subError;

    const username = this._value("username");
    const password = this._value("password");
    if (password && !username) {
      errors.username = localize("camera.username_required");
    }
    // The server would replace the saved password with an empty one.
    if (this.camera && !this._forgotten && username && !password) {
      errors.password = localize("camera.password_required");
    }
    return errors;
  }

  private _input(): CameraInput {
    const { camera } = this;
    const { enabled, external_ids, recording } = camera ?? {
      enabled: true,
      external_ids: {},
      recording: NEW_CAMERA_RECORDING,
    };
    const common = {
      name: this._text("name"),
      enabled,
      external_ids,
      recording,
    };
    if (camera?.source === "matter") {
      return { ...common, source: "matter", streams: camera.streams };
    }
    const streams = {
      main: this._text("main"),
      sub: this._text("sub") || null,
    };
    // The server refuses to record a substream that the camera does not have.
    const recorded = recording.streams.filter(
      (stream) => stream !== "sub" || streams.sub,
    );
    return {
      ...common,
      recording: { ...recording, streams: recorded },
      source: "rtsp",
      streams,
    };
  }

  /**
   * The user name and password to save. Without them the server keeps what it has.
   */
  private _credentials(): CameraCredentials | undefined {
    const username = this._value("username");
    return username
      ? { username, password: this._value("password") }
      : undefined;
  }

  private _text(field: Field): string {
    return this._value(field).trim();
  }

  private _value(field: Field): string {
    const input = this.renderRoot.querySelector<WaInput>(`[name="${field}"]`);
    return input?.value ?? "";
  }
}

function checkAddress(address: string): string {
  if (!/^rtsps?:\/\/./i.test(address)) return localize("camera.address_scheme");
  if (address.includes(MASK)) return localize("camera.address_masked");
  return "";
}

declare global {
  interface HTMLElementTagNameMap {
    "ca-camera-dialog": CaCameraDialog;
  }
}
