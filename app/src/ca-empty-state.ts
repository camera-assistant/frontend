import "@home-assistant/webawesome/dist/components/icon/icon.js";
import { LitElement, css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { iconSource } from "./icons";

/**
 * Says why there is nothing to show: an icon, a title and one line of text, in the middle of the
 * space it gets.
 *
 * @slot - A link or button that helps the user on.
 */
@customElement("ca-empty-state")
export class CaEmptyState extends LitElement {
  static override styles = css`
    :host {
      height: 100%;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 10px;
      text-align: center;
      color: var(--secondary-text-color);
    }
    wa-icon {
      width: 56px;
      height: 56px;
      font-size: 56px;
    }
    h1 {
      margin: 0;
      color: var(--primary-text-color);
      font-size: 17px;
      font-weight: 500;
    }
    p {
      margin: 0;
    }
  `;

  /** The path of an icon of `@mdi/js`. */
  @property() icon = "";
  @property() heading = "";
  @property() text = "";

  protected override render() {
    return html`
      <wa-icon src=${iconSource(this.icon)}></wa-icon>
      <h1>${this.heading}</h1>
      <p>${this.text}</p>
      <slot></slot>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ca-empty-state": CaEmptyState;
  }
}
