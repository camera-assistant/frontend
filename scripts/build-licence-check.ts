import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { normalizePath, type Plugin } from "vite";
import {
  ALLOWED,
  readLockPackages,
  refusedPackages,
  type LockPackages,
} from "./licences.ts";

const repository = fileURLToPath(new URL("..", import.meta.url));

/**
 * Fails the build when a package that is part of it has a licence that the project does not accept
 * in what it publishes. A package is part of the build when the build imports a module of it or
 * holds a file of it, such as a font.
 */
export function buildLicenceCheck(): Plugin {
  let root: string;
  return {
    name: "build-licence-check",
    apply: "build",
    configResolved(config) {
      root = config.root;
    },
    generateBundle(_options, bundle) {
      const assets = Object.values(bundle).flatMap((file) =>
        file.type === "asset" ? file.originalFileNames : [],
      );
      const files = [
        // Not the modules of the chunks: a module whose constants are inlined is in none of them.
        ...this.getModuleIds(),
        ...assets.map((file) => resolve(root, file)),
      ].map((file) => normalizePath(relative(repository, file)));
      const refused = refusedPackages(
        packagesOf(files, readLockPackages()),
        ALLOWED,
      );
      if (refused.length > 0) {
        this.error(
          `The build contains packages with a licence that is not allowed: ${refused.join(", ")}`,
        );
      }
    },
  };
}

/**
 * Returns the packages that the files belong to. Pass paths relative to the folder of the lock
 * file. The project's own files belong to no package.
 */
export function packagesOf(
  files: string[],
  packages: LockPackages,
): LockPackages {
  const folders = files.flatMap(
    (file) => /^.*node_modules\/(@[^/]+\/)?[^/]+/.exec(file)?.[0] ?? [],
  );
  return Object.fromEntries(
    folders.map((folder) => [folder, packages[folder] ?? {}]),
  );
}
