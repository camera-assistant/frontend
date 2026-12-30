/**
 * Returns the `src` of a `wa-icon` that shows an icon of `@mdi/js`. Pass the icon's path.
 */
export function iconSource(path: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="currentColor" d="${path}"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
