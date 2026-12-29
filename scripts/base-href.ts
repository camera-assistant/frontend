import type { Plugin } from "vite";

/**
 * Returns the `href` of the `<base>` tag for a request path: the relative path back to the app root.
 *
 * Pass the path within the app, with its leading slash and without a query. The server applies the
 * same rule when it serves `index.html`.
 */
export function baseHref(requestPath: string): string {
  return "../".repeat(requestPath.split("/").length - 2) || "./";
}

/**
 * Makes the development server fill in the `<base>` tag of `index.html` for each request.
 */
export function baseHrefPlugin(): Plugin {
  return {
    name: "base-href",
    apply: "serve",
    transformIndexHtml(html, { originalUrl = "/" }) {
      const { pathname } = new URL(originalUrl, "http://localhost");
      return html.replace(
        '<base href="./"',
        `<base href="${baseHref(pathname)}"`,
      );
    },
  };
}
