/**
 * Fails when an asset in the built dist/index.html has a URL that is not relative. Such a URL
 * breaks the app under a path prefix.
 */
import { readFileSync } from "node:fs";
import { Window } from "happy-dom";

const page = new URL("../dist/index.html", import.meta.url);
const document = new new Window().DOMParser().parseFromString(
  readFileSync(page, "utf8"),
  "text/html",
);

const urls = [
  ...document.querySelectorAll("[src], link[href], base[href]"),
].map(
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
} else {
  console.log(
    `Asset URLs in dist/index.html are relative (${urls.length} checked).`,
  );
}
