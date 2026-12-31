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

/**
 * The look of a `wa-dialog` with a form in it, which is a full page on a phone. Put the buttons in
 * `.actions`, in the footer.
 */
export const dialogStyles = css`
  wa-dialog {
    --width: 520px;
    --spacing: 24px;
  }
  wa-dialog::part(dialog) {
    border-radius: 24px;
  }
  wa-dialog::part(header) {
    padding: 22px 24px 0;
  }
  wa-dialog::part(title) {
    font-size: 20px;
    font-weight: 400;
    line-height: 1.45;
  }
  wa-dialog::part(close-button) {
    display: none;
  }
  wa-dialog::part(body) {
    padding: 16px 24px 4px;
  }
  wa-dialog::part(footer) {
    padding: 0 24px 16px;
  }

  p {
    margin: 0 0 16px;
  }
  .note {
    color: var(--secondary-text-color);
  }
  .error {
    color: var(--error-color);
    font-size: 13px;
  }
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .actions {
    flex: 1;
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 8px;
  }

  @media (max-width: 700px) {
    wa-dialog {
      --backdrop-color: transparent;
    }
    /* The whole page below the top bar of the app. */
    wa-dialog::part(dialog) {
      width: 100%;
      max-width: none;
      height: calc(100% - 56px);
      max-height: none;
      margin: 56px 0 0;
      border-radius: 0;
      box-shadow: none;
    }
    wa-dialog::part(header) {
      padding: 16px 14px 0;
    }
    wa-dialog::part(body) {
      padding: 16px 14px 4px;
    }
    wa-dialog::part(footer) {
      padding: 0 14px 16px;
    }
  }
`;
