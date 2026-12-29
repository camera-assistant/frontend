import { defineConfig } from "vitest/config";

export default defineConfig({
  root: "app",
  // Relative URLs, so the app also works under a path prefix.
  base: "./",
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    // The minified build drops the licence notices of the bundled packages.
    license: { fileName: "third-party-licenses.md" },
  },
  test: {
    root: import.meta.dirname,
    include: ["{app,packages/*}/src/**/*.test.ts"],
  },
});
