import { mdiVideoOutline } from "@mdi/js";
import { LitElement, html } from "lit";
import { customElement } from "lit/decorators.js";
import "../ca-empty-state";
import { localize } from "../localize";

/**
 * The list of cameras.
 */
@customElement("ca-page-cameras")
export class CaPageCameras extends LitElement {
  protected override render() {
    return html`
      <ca-empty-state
        .icon=${mdiVideoOutline}
        .heading=${localize("cameras.empty_title")}
        .text=${localize("cameras.empty_text")}
      ></ca-empty-state>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ca-page-cameras": CaPageCameras;
  }
}
