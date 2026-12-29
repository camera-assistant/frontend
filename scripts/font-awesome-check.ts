import type { Plugin } from "vite";

/**
 * Fails the build when it contains Font Awesome's icons or the address of its servers. The licence
 * of the icons, CC BY 4.0, is not one the project accepts, and the app loads nothing from another
 * server.
 */
export function fontAwesomeCheck(): Plugin {
  return {
    name: "font-awesome-check",
    generateBundle(_options, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type === "chunk" && file.code.includes("fontawesome")) {
          this.error(
            `${file.fileName} contains Font Awesome icons or addresses.`,
          );
        }
      }
    },
  };
}
