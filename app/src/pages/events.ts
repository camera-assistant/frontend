import { mdiCalendarBlankOutline } from "@mdi/js";
import { LitElement, html } from "lit";
import { customElement } from "lit/decorators.js";
import "../ca-empty-state";
import { localize } from "../localize";

/**
 * The list of events.
 */
@customElement("ca-page-events")
export class CaPageEvents extends LitElement {
  protected override render() {
    return html`
      <ca-empty-state
        .icon=${mdiCalendarBlankOutline}
        .heading=${localize("events.empty_title")}
        .text=${localize("events.empty_text")}
      ></ca-empty-state>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ca-page-events": CaPageEvents;
  }
}
