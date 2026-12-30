import "@home-assistant/webawesome/dist/components/icon/icon.js";
import { Router } from "@lit-labs/router";
import {
  mdiAccountCircleOutline,
  mdiCalendarBlankOutline,
  mdiPulse,
  mdiTune,
  mdiVideoOutline,
} from "@mdi/js";
import { LitElement, css, html, nothing } from "lit";
import { customElement, property } from "lit/decorators.js";
import { stripBase, withBase } from "./base-path";
import { iconSource } from "./icons";
import { localize } from "./localize";
import { notFound, routes } from "./routes";

const TABS = [
  { path: "/cameras", label: "nav.cameras", icon: mdiVideoOutline },
  { path: "/events", label: "nav.events", icon: mdiCalendarBlankOutline },
  { path: "/settings", label: "nav.settings", icon: mdiTune },
  { path: "/status", label: "nav.health", icon: mdiPulse },
] as const;

/**
 * The frame around every page: the top bar, the navigation and the page of the current address.
 *
 * @fires ca-sign-out - The user chose to sign out.
 */
@customElement("ca-shell")
export class CaShell extends LitElement {
  static override styles = css`
    :host {
      height: 100vh;
      height: 100dvh;
      display: flex;
      flex-direction: column;
    }
    header {
      flex: none;
      box-sizing: border-box;
      height: 56px;
      padding: 0 16px;
      display: flex;
      align-items: center;
      gap: 24px;
      background: var(--app-header-background-color);
      color: var(--app-header-text-color);
    }
    .name {
      font-size: 20px;
      white-space: nowrap;
    }
    a {
      color: inherit;
      text-decoration: none;
    }
    a:focus-visible,
    button:focus-visible {
      outline: 2px solid currentColor;
      outline-offset: -4px;
    }
    wa-icon {
      width: 22px;
      height: 22px;
      font-size: 22px;
    }

    .tabs {
      display: flex;
      height: 100%;
    }
    .tabs a {
      display: flex;
      align-items: center;
      padding: 0 16px;
      border-block: 2px solid transparent;
      opacity: 0.75;
      font-size: 13px;
      font-weight: 500;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .tabs a[aria-current] {
      opacity: 1;
      border-bottom-color: currentColor;
    }

    button {
      border: none;
      background: none;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    .account {
      width: 40px;
      height: 40px;
      margin: 0 -9px 0 auto;
      padding: 0;
      display: grid;
      place-items: center;
    }
    .menu {
      position: fixed;
      inset: 52px 8px auto auto;
      margin: 0;
      padding: 8px 0;
      border: 1px solid var(--divider-color);
      border-radius: 12px;
      background: var(--card-background-color);
      color: var(--primary-text-color);
      box-shadow: 0 3px 8px rgba(0, 0, 0, 0.3);
    }
    .menu button {
      min-width: 160px;
      padding: 12px 16px;
      text-align: start;
    }
    .menu button:hover {
      background: var(--input-fill-color);
    }

    .lost {
      margin: 0;
      padding: 6px 16px;
      background: var(--primary-text-color);
      color: var(--primary-background-color);
      font-size: 13px;
      text-align: center;
    }

    main {
      flex: 1;
      overflow: auto;
      padding: 20px 24px;
    }

    .bottom {
      flex: none;
      display: none;
      height: 64px;
      border-top: 1px solid var(--divider-color);
      background: var(--card-background-color);
    }
    .bottom a {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      color: var(--secondary-text-color);
      font-size: 11px;
    }
    .bottom a[aria-current] {
      color: var(--primary-color);
      font-weight: 500;
    }

    @media (max-width: 700px) {
      .tabs {
        display: none;
      }
      .bottom {
        display: flex;
      }
      main {
        padding: 12px;
      }
    }
  `;

  /** Shows that the connection to the server is lost. */
  @property({ type: Boolean }) reconnecting = false;
  /** Shows the account button. */
  @property({ type: Boolean }) canSignOut = false;

  private readonly _router = new Router(
    this,
    [{ path: withBase("/"), enter: () => this._openCameras() }, ...routes],
    { fallback: notFound },
  );

  protected override render() {
    return html`
      <header>
        <span class="name">${localize("app.name")}</span>
        <nav class="tabs" aria-label=${localize("nav.label")}>
          ${TABS.map((tab) => this._renderLink(tab, localize(tab.label)))}
        </nav>
        ${this.canSignOut ? this._renderAccount() : nothing}
      </header>
      <div role="status">
        ${
          this.reconnecting
            ? html`<p class="lost">${localize("connection.lost")}</p>`
            : nothing
        }
      </div>
      <main>${this._router.outlet()}</main>
      <nav class="bottom" aria-label=${localize("nav.label")}>
        ${TABS.map((tab) =>
          this._renderLink(
            tab,
            html`<wa-icon src=${iconSource(tab.icon)}></wa-icon>
              ${localize(tab.label)}`,
          ),
        )}
      </nav>
    `;
  }

  private _renderLink({ path }: (typeof TABS)[number], content: unknown) {
    const current = `${stripBase(location.pathname)}/`.startsWith(`${path}/`);
    return html`
      <a href=${path.slice(1)} aria-current=${current ? "page" : nothing}
        >${content}</a
      >
    `;
  }

  private _renderAccount() {
    return html`
      <button
        class="account"
        type="button"
        aria-label=${localize("account.label")}
        popovertarget="account-menu"
      >
        <wa-icon src=${iconSource(mdiAccountCircleOutline)}></wa-icon>
      </button>
      <div class="menu" id="account-menu" popover>
        <button type="button" @click=${() => this._signOut()}>
          ${localize("account.sign_out")}
        </button>
      </div>
    `;
  }

  private _signOut(): void {
    this.dispatchEvent(new CustomEvent("ca-sign-out"));
  }

  private _openCameras(): boolean {
    const path = withBase("/cameras");
    history.replaceState(null, "", path);
    void this._router.goto(path);
    return false;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ca-shell": CaShell;
  }
}
