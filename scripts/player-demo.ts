import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

const PATH = "/demo/";
const folder = fileURLToPath(
  new URL("../packages/components/demo/", import.meta.url),
);

/**
 * Makes the development server serve the demo page of the player at `/demo/`. The build leaves the
 * page out.
 */
export function playerDemoPlugin(): Plugin {
  return {
    name: "player-demo",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const [path, query] = (request.url ?? "").split("?");
        if (!path.startsWith(PATH)) {
          next();
          return;
        }
        const file = folder + (path.slice(PATH.length) || "index.html");
        if (!existsSync(file)) {
          // Vite would answer with the page of the app.
          response.writeHead(404).end();
          return;
        }
        if (file.endsWith(".m3u8")) {
          // Vite does not know this type.
          response.setHeader("Content-Type", "application/vnd.apple.mpegurl");
        }
        // Vite serves a file outside its root, the app, under "/@fs".
        request.url = `/@fs${file}${query ? `?${query}` : ""}`;
        next();
      });
    },
  };
}
