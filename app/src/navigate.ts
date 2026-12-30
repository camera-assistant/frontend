import { withBase } from "./base-path";

/**
 * Shows the page for a path within the app, such as `/cameras`, in place of the current page. The
 * browser's back button does not return to the current page.
 */
export function replacePage(path: string): void {
  history.replaceState(null, "", withBase(path));
  // The router reads the address again after this event.
  window.dispatchEvent(new PopStateEvent("popstate"));
}
