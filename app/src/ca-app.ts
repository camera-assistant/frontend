import "@home-assistant/webawesome/dist/components/spinner/spinner.js";
import { SchemaVersionError } from "@camera-assistant/api";
import { ContextProvider } from "@lit/context";
import { mdiLanDisconnect, mdiUpdate } from "@mdi/js";
import { LitElement, css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import "./ca-empty-state";
import "./ca-shell";
import "./ca-sign-in";
import { clientContext } from "./client-context";
import { localize } from "./localize";
import { Session, type Credentials } from "./session";

/**
 * The root element of the app. It connects to the server and shows what fits the connection: the
 * pages, the sign-in page or a message.
 */
@customElement("ca-app")
export class CaApp extends LitElement {
  static override styles = css`
    .message {
      height: 100vh;
      height: 100dvh;
      box-sizing: border-box;
      padding: 16px;
      display: grid;
      place-items: center;
    }
    wa-spinner {
      font-size: 40px;
    }
  `;

  /** The session to use. Set it before the element is added to the page. */
  @property({ attribute: false }) session = new Session();

  private readonly _client = new ContextProvider(this, {
    context: clientContext,
  });
  private _unsubscribe?: () => void;

  override connectedCallback(): void {
    super.connectedCallback();
    this._client.setValue(this.session.client);
    this._unsubscribe = this.session.onChange(() => this.requestUpdate());
    this.session.client.connect();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._unsubscribe?.();
    this.session.client.close();
  }

  protected override render() {
    const { session } = this;
    switch (session.state) {
      case "connecting":
        return html`
          <main class="message" aria-label=${localize("connection.connecting")}>
            <wa-spinner></wa-spinner>
          </main>
        `;
      case "unreachable":
        return html`
          <main class="message">
            <ca-empty-state
              .icon=${mdiLanDisconnect}
              .heading=${localize("connection.unreachable_title")}
              .text=${localize("connection.unreachable_text")}
            ></ca-empty-state>
          </main>
        `;
      case "incompatible":
        return this._renderIncompatible();
      case "signed_out":
      case "signing_in":
        return html`
          <ca-sign-in
            .busy=${session.state === "signing_in"}
            .refused=${session.passwordRefused}
            .failed=${session.signInFailed}
            @ca-sign-in=${(event: CustomEvent<Credentials>) =>
              session.signIn(event.detail)}
          ></ca-sign-in>
        `;
      case "connected":
      case "reconnecting":
        return html`
          <ca-shell
            .reconnecting=${session.state === "reconnecting"}
            .canSignOut=${session.canSignOut}
            @ca-sign-out=${() => void session.signOut()}
          ></ca-shell>
        `;
    }
  }

  private _renderIncompatible() {
    const { error } = this.session.client;
    const appOutdated =
      error instanceof SchemaVersionError && error.outdated === "client";
    return html`
      <main class="message">
        <ca-empty-state
          .icon=${mdiUpdate}
          .heading=${localize(
            appOutdated
              ? "connection.app_outdated_title"
              : "connection.server_outdated_title",
          )}
          .text=${localize(
            appOutdated
              ? "connection.app_outdated_text"
              : "connection.server_outdated_text",
          )}
        ></ca-empty-state>
      </main>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ca-app": CaApp;
  }
}
