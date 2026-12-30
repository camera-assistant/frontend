import { LitElement, html } from "lit";
import { customElement } from "lit/decorators.js";
import { version } from "../package.json";
import { localize } from "./localize";

/**
 * The root element of the app.
 */
@customElement("ca-app")
export class CaApp extends LitElement {
  protected override render() {
    return html`
      <h1>${localize("app.name")}</h1>
      <p>${localize("app.version", { version })}</p>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ca-app": CaApp;
  }
}
