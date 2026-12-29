/**
 * Fails when an asset in the built dist/index.html has a URL that is not relative, or when the
 * `<base>` tag that the server rewrites is missing. Both break the app under a path prefix.
 */
import { readFileSync } from "node:fs";
import { Window } from "happy-dom";

const page = new URL("../dist/index.html", import.meta.url);
const source = readFileSync(page, "utf8");
const document = new new Window().DOMParser().parseFromString(
  source,
  "text/html",
);

// The server replaces this exact text, so it must be there once.
const baseTags = source.split('<base href="./"').length - 1;
const urls = [...document.querySelectorAll("[src], link[href]")].map(
  (element) =>
    element.getAttribute("src") ?? element.getAttribute("href") ?? "",
);
// A leading slash or a scheme, such as "https:".
const notRelative = urls.filter((url) =>
  /^\s*(\/|[a-z][a-z\d+.-]*:)/i.test(url),
);

if (urls.length === 0) {
  console.error(
    "dist/index.html references no assets, so there is nothing to check.",
  );
  process.exitCode = 1;
} else if (notRelative.length > 0) {
  console.error(
    `URLs in dist/index.html that are not relative: ${notRelative.join(", ")}`,
  );
  process.exitCode = 1;
} else if (baseTags !== 1) {
  console.error(
    `dist/index.html must hold <base href="./"> once, found ${baseTags}.`,
  );
  process.exitCode = 1;
} else {
  console.log(
    `Asset URLs in dist/index.html are relative (${urls.length} checked).`,
  );
}
