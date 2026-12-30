/**
 * The path under which the app is served, with a slash at the end. It is `/`, or for example
 * `/some/prefix/` behind a reverse proxy.
 */
export const BASE_PATH = new URL(document.baseURI).pathname;

/**
 * Returns the full path for a path within the app, such as `/cameras`.
 */
export function withBase(path: string): string {
  return BASE_PATH + path.slice(1);
}

/**
 * Returns the path within the app for a full path. A path outside the app comes back unchanged.
 */
export function stripBase(pathname: string): string {
  return pathname.startsWith(BASE_PATH)
    ? pathname.slice(BASE_PATH.length - 1)
    : pathname;
}
