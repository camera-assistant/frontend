import "@home-assistant/webawesome/dist/components/button/button.js";
import "@home-assistant/webawesome/dist/components/icon/icon.js";
import "@home-assistant/webawesome/dist/components/input/input.js";
import type WaInput from "@home-assistant/webawesome/dist/components/input/input.js";
import { mdiVideoOutline } from "@mdi/js";
import { LitElement, css, html, nothing } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { iconSource } from "./icons";
import { localize } from "./localize";
import type { Credentials } from "./session";

/**
 * The page to sign in with a user name and password. While the server has no user yet, it offers to
 * create the first one instead.
 *
 * @fires {CustomEvent<Credentials>} ca-sign-in - The user submitted the form.
 */
@customElement("ca-sign-in")
export class CaSignIn extends LitElement {
  static override styles = css`
    :host {
      min-height: 100vh;
      min-height: 100dvh;
      box-sizing: border-box;
      padding: 16px;
      display: grid;
      grid-template-columns: minmax(0, 380px);
      place-content: center;
    }
    main {
      padding: 26px 24px 18px;
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 12px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 18px;
      color: var(--primary-color);
      font-size: 16px;
      font-weight: 500;
    }
    wa-icon {
      width: 22px;
      height: 22px;
      font-size: 22px;
    }
    h1 {
      margin: 0 0 16px;
      font-size: 20px;
      font-weight: 400;
    }
    .explanation {
      margin: -8px 0 16px;
      color: var(--secondary-text-color);
      font-size: 13px;
    }
    .error {
      margin: -4px 0 12px;
      color: var(--error-color);
      font-size: 13px;
    }

    wa-input {
      --wa-form-control-background-color: transparent;
      --wa-form-control-border-width: 0;
      --wa-form-control-height: 22px;
      --wa-form-control-padding-inline: 0;
      --wa-form-control-required-content: "";
      --wa-focus-ring-width: 0;
      margin-bottom: 12px;
      padding: 7px 12px 8px;
      border-bottom: 1px solid var(--secondary-text-color);
      border-radius: 6px 6px 0 0;
      background: var(--input-fill-color);
      font-size: 15px;
    }
    wa-input::part(label) {
      margin: 0;
      color: var(--secondary-text-color);
      font-size: 11px;
      font-weight: 400;
      line-height: 1.45;
    }
    wa-input:focus-within {
      padding-bottom: 7px;
      border-bottom: 2px solid var(--primary-color);
    }
    wa-input:focus-within::part(label) {
      color: var(--primary-color);
    }

    .actions {
      display: flex;
      justify-content: flex-end;
    }
    wa-button {
      --wa-form-control-height: 36px;
      --wa-form-control-padding-inline: 16px;
      font-size: 13px;
    }
    wa-button::part(button) {
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
  `;

  /** The server is checking the user name and password. */
  @property({ type: Boolean }) busy = false;
  /** Shows that the server refused the user name and password. */
  @property({ type: Boolean }) refused = false;
  /** Shows that a fault of the server stopped the sign-in. */
  @property({ type: Boolean }) failed = false;

  /** `undefined` until the server has answered. */
  @state() private _firstStart?: boolean;
  @query('[name="username"]') private readonly _username!: WaInput;
  @query('[name="password"]') private readonly _password!: WaInput;

  override connectedCallback(): void {
    super.connectedCallback();
    document.addEventListener("visibilitychange", this._onVisibilityChange);
    void this._checkFirstStart();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener("visibilitychange", this._onVisibilityChange);
  }

  protected override render() {
    if (this._firstStart === undefined) return nothing;
    return html`
      <main>
        <div class="brand">
          <wa-icon src=${iconSource(mdiVideoOutline)}></wa-icon>
          ${localize("app.name")}
        </div>
        ${this._firstStart ? this._renderFirstStart() : this._renderForm()}
      </main>
    `;
  }

  private _renderFirstStart() {
    return html`
      <h1>${localize("first_start.title")}</h1>
      <p class="explanation">${localize("first_start.text")}</p>
      <div class="actions">
        <wa-button variant="brand" pill href="setup" target="_blank">
          ${localize("first_start.open")}
        </wa-button>
      </div>
    `;
  }

  private _renderForm() {
    const error = this.refused
      ? "sign_in.refused"
      : this.failed
        ? "sign_in.failed"
        : undefined;
    return html`
      <h1>${localize("sign_in.title")}</h1>
      <form @submit=${(event: SubmitEvent) => this._submit(event)}>
        <wa-input
          name="username"
          label=${localize("sign_in.username")}
          autocomplete="username"
          autocapitalize="none"
          autocorrect="off"
          spellcheck="false"
          autofocus
          required
        ></wa-input>
        <wa-input
          name="password"
          type="password"
          label=${localize("sign_in.password")}
          autocomplete="current-password"
          required
        ></wa-input>
        <div role="alert">
          ${error ? html`<p class="error">${localize(error)}</p>` : nothing}
        </div>
        <div class="actions">
          <wa-button type="submit" variant="brand" pill ?loading=${this.busy}>
            ${localize("sign_in.submit")}
          </wa-button>
        </div>
      </form>
    `;
  }

  private _submit(event: SubmitEvent): void {
    event.preventDefault();
    const detail: Credentials = {
      username: this._username.value ?? "",
      password: this._password.value ?? "",
    };
    this.dispatchEvent(new CustomEvent("ca-sign-in", { detail }));
  }

  // The server's page to create the first user opens in another tab.
  private readonly _onVisibilityChange = (): void => {
    if (this._firstStart && document.visibilityState === "visible") {
      void this._checkFirstStart();
    }
  };

  private async _checkFirstStart(): Promise<void> {
    // Without an answer the form is the page to fall back on.
    const response = await fetch(new URL("setup", document.baseURI)).catch(
      () => null,
    );
    this._firstStart = response?.status === 200;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ca-sign-in": CaSignIn;
  }
}
