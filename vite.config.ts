import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { baseHrefPlugin } from "./scripts/base-href.ts";
import { buildLicenceCheck } from "./scripts/build-licence-check.ts";
import { fontAwesomeCheck } from "./scripts/font-awesome-check.ts";
import { playerDemoPlugin } from "./scripts/player-demo.ts";

const server = process.env.CA_SERVER ?? "http://127.0.0.1:18557";

export default defineConfig({
  root: "app",
  // Relative URLs, so the app also works under a path prefix.
  base: "./",
  plugins: [
    baseHrefPlugin(),
    buildLicenceCheck(),
    fontAwesomeCheck(),
    playerDemoPlugin(),
  ],
  resolve: {
    alias: [
      {
        // Web Awesome's own icon libraries hold Font Awesome's icons, which the project cannot
        // ship, and fetch others from Font Awesome's servers.
        find: /^\.\/library\.(system|default)\.js$/,
        replacement: `${fileURLToPath(new URL("app/src/", import.meta.url))}$1-icons.ts`,
      },
    ],
  },
  server: {
    proxy: {
      "/ws": { target: server, ws: true },
      "/setup": server,
    },
  },
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    // The minified build drops the licence notices of the bundled packages.
    license: { fileName: "third-party-licenses.md" },
  },
  test: {
    root: import.meta.dirname,
    include: ["{app,packages/*}/src/**/*.test.ts", "scripts/**/*.test.ts"],
  },
});
