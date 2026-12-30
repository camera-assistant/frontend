import { css } from "lit";

/**
 * The look of every `wa-input`: a filled box with the label in it, and the hint below it. A field
 * with a `custom-error` shows its hint as an error.
 */
export const fieldStyles = css`
  wa-input {
    --wa-form-control-border-width: 0;
    --wa-form-control-padding-inline: 12px;
    --wa-form-control-required-content: "";
    --wa-focus-ring-width: 0;
    margin-bottom: 12px;
    font-size: 15px;
  }
  wa-input::part(label) {
    margin: 0;
    padding: 7px 12px 0;
    border-radius: 6px 6px 0 0;
    background: var(--input-fill-color);
    color: var(--secondary-text-color);
    font-size: 11px;
    font-weight: 400;
    line-height: 1.45;
  }
  wa-input::part(base) {
    height: 31px;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--secondary-text-color);
    border-radius: 0;
    background: var(--input-fill-color);
  }
  wa-input::part(hint) {
    margin: 6px 12px 0;
    font-size: 12px;
  }
  wa-input:focus-within::part(label) {
    color: var(--primary-color);
  }
  wa-input:focus-within::part(base) {
    padding-bottom: 7px;
    border-bottom: 2px solid var(--primary-color);
  }
  wa-input[custom-error]::part(hint) {
    color: var(--error-color);
  }
  wa-input[custom-error]::part(base) {
    border-bottom-color: var(--error-color);
  }
`;

/**
 * The look of every `wa-button`.
 */
export const buttonStyles = css`
  wa-button {
    --wa-form-control-height: 36px;
    --wa-form-control-padding-inline: 16px;
    font-size: 13px;
  }
  wa-button::part(button) {
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }
`;
