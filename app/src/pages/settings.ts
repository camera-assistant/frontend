import { mdiTune } from "@mdi/js";
import { LitElement, html } from "lit";
import { customElement } from "lit/decorators.js";
import "../ca-empty-state";
import { localize } from "../localize";

/**
 * The settings for recording and storage.
 */
@customElement("ca-page-settings")
export class CaPageSettings extends LitElement {
  protected override render() {
    return html`
      <ca-empty-state
        .icon=${mdiTune}
        .heading=${localize("settings.empty_title")}
        .text=${localize("settings.empty_text")}
      ></ca-empty-state>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ca-page-settings": CaPageSettings;
  }
}
