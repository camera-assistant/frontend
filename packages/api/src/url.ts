/**
 * Returns the address of the server's WebSocket, relative to a base URL.
 *
 * The base defaults to the page's own base URL, so a page at `http://host/prefix/` gets
 * `ws://host/prefix/ws`. Pass a base URL where there is no page.
 */
export function webSocketUrl(base: string = document.baseURI): string {
  return new URL("ws", base).href.replace(/^http/, "ws");
}
