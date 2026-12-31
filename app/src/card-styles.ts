import { css } from "lit";

/**
 * The look of a `.card`, and of a `.row` in it that opens something. Put an `.icon`, a `.text` with
 * a `.name` and `.details`, and a `.chevron` in the row, which is a link or a button.
 */
export const cardStyles = css`
  wa-icon {
    width: 22px;
    height: 22px;
    font-size: 22px;
  }
  .card {
    width: 100%;
    max-width: 760px;
    box-sizing: border-box;
    margin: 0 auto;
    border: 1px solid var(--divider-color);
    border-radius: 12px;
    background: var(--card-background-color);
    overflow: hidden;
  }
  .row {
    width: 100%;
    min-height: 64px;
    box-sizing: border-box;
    padding: 12px 16px;
    display: flex;
    align-items: center;
    gap: 14px;
    border: none;
    background: none;
    color: inherit;
    font: inherit;
    text-align: start;
    text-decoration: none;
    cursor: pointer;
  }
  .row:hover {
    background: var(--input-fill-color);
  }
  .row:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: -2px;
    border-radius: 12px;
  }
  .icon {
    flex: none;
    width: 40px;
    height: 40px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: var(--input-fill-color);
  }
  .icon,
  .chevron,
  .details {
    color: var(--secondary-text-color);
  }
  .text {
    flex: 1;
    min-width: 0;
  }
  .name {
    display: block;
    font-size: 15px;
    overflow-wrap: anywhere;
  }
  .details {
    display: block;
    font-size: 13px;
  }

  @media (max-width: 700px) {
    .row {
      padding: 10px 12px;
      gap: 12px;
    }
  }
`;
