import { mdiVideoOutline } from "@mdi/js";
import { LitElement, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import "../ca-empty-state";
import { localize } from "../localize";

/**
 * One camera and its recordings.
 */
@customElement("ca-page-camera")
export class CaPageCamera extends LitElement {
  @property() cameraId = "";

  protected override render() {
    return html`
      <ca-empty-state
        .icon=${mdiVideoOutline}
        .heading=${localize("camera.empty_title")}
        .text=${localize("camera.empty_text")}
      ></ca-empty-state>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ca-page-camera": CaPageCamera;
  }
}
