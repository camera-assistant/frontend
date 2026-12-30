import { mdiCalendarBlankOutline } from "@mdi/js";
import { LitElement, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import "../ca-empty-state";
import { localize } from "../localize";

/**
 * One event and its recording.
 */
@customElement("ca-page-event")
export class CaPageEvent extends LitElement {
  @property() eventId = "";

  protected override render() {
    return html`
      <ca-empty-state
        .icon=${mdiCalendarBlankOutline}
        .heading=${localize("event.empty_title")}
        .text=${localize("event.empty_text")}
      ></ca-empty-state>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ca-page-event": CaPageEvent;
  }
}
