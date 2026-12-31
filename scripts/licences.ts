import { readFileSync } from "node:fs";

/** The packages of a `package-lock.json`, by their folder, such as `node_modules/lit`. */
export type LockPackages = Record<string, { license?: string; link?: boolean }>;

/** The licences the project accepts, as SPDX identifiers. */
export const ALLOWED: readonly string[] = [
  "Apache-2.0",
  "MIT",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "ISC",
  "Zlib",
  "Unicode-3.0",
  "MPL-2.0",
  "CDLA-Permissive-2.0",
];

/** The licences for a package that is installed but may not be part of the build. */
export const ALLOWED_OUTSIDE_BUILD: readonly string[] = [
  ...ALLOWED,
  "BlueOak-1.0.0",
];

/**
 * Returns the packages of the repository's `package-lock.json`.
 */
export function readLockPackages(): LockPackages {
  const lockFile = new URL("../package-lock.json", import.meta.url);
  const { packages } = JSON.parse(readFileSync(lockFile, "utf8")) as {
    packages: LockPackages;
  };
  return packages;
}

/**
 * Returns the entries that npm installs from a registry, so without the project's own packages.
 */
export function installedPackages(packages: LockPackages): LockPackages {
  return Object.fromEntries(
    Object.entries(packages).filter(
      ([folder, { link }]) => folder.includes("node_modules/") && !link,
    ),
  );
}

/**
 * Returns the packages whose licence is not in `allowed`, each as text with its folder and
 * licence.
 */
export function refusedPackages(
  packages: LockPackages,
  allowed: readonly string[],
): string[] {
  return Object.entries(packages)
    .filter(([, { license }]) => !isAllowed(license, allowed))
    .map(([folder, { license }]) => `${folder} (${license || "no licence"})`);
}

/**
 * Returns whether an SPDX licence expression is allowed: one side of an `OR`, or both sides of an
 * `AND`, must be in `allowed`. A side that is not an identifier of `allowed` counts as refused, so
 * a missing licence is not allowed. Neither is an expression whose brackets do not pair.
 */
export function isAllowed(
  expression: string | undefined,
  allowed: readonly string[],
): boolean {
  let rest = expression ?? "";
  const group = /\(([^()]*)\)/;
  while (group.test(rest)) {
    // A group becomes one identifier with the same outcome.
    rest = rest.replace(group, (_, inner: string) =>
      isAllowed(inner, allowed) ? allowed[0] : "refused",
    );
  }
  // A bracket that is left has no partner, so the sides below are not the real ones.
  if (/[()]/.test(rest)) return false;
  // AND binds tighter than OR.
  return rest
    .split(" OR ")
    .some((side) =>
      side.split(" AND ").every((id) => allowed.includes(id.trim())),
    );
}
