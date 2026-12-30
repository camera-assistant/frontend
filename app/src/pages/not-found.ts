import { mdiMapMarkerQuestionOutline } from "@mdi/js";
import { LitElement, css, html } from "lit";
import { customElement } from "lit/decorators.js";
import "../ca-empty-state";
import { localize } from "../localize";

/**
 * Shown for an address that has no page.
 */
@customElement("ca-page-not-found")
export class CaPageNotFound extends LitElement {
  static override styles = css`
    a {
      color: var(--primary-color);
    }
  `;

  protected override render() {
    return html`
      <ca-empty-state
        .icon=${mdiMapMarkerQuestionOutline}
        .heading=${localize("not_found.title")}
        .text=${localize("not_found.text")}
      >
        <a href="cameras">${localize("not_found.link")}</a>
      </ca-empty-state>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ca-page-not-found": CaPageNotFound;
  }
}
