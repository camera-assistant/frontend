import { mdiPulse } from "@mdi/js";
import { LitElement, html } from "lit";
import { customElement } from "lit/decorators.js";
import "../ca-empty-state";
import { localize } from "../localize";

/**
 * The state of the cameras, the storage and the server.
 */
@customElement("ca-page-health")
export class CaPageHealth extends LitElement {
  protected override render() {
    return html`
      <ca-empty-state
        .icon=${mdiPulse}
        .heading=${localize("health.empty_title")}
        .text=${localize("health.empty_text")}
      ></ca-empty-state>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ca-page-health": CaPageHealth;
  }
}
