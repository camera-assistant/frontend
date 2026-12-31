/**
 * Fails when a package in package-lock.json has a licence that the project does not accept. The
 * file lists the packages of every platform, also those that npm does not install on this one.
 */
import {
  ALLOWED_OUTSIDE_BUILD,
  installedPackages,
  readLockPackages,
  refusedPackages,
} from "./licences.ts";

const packages = installedPackages(readLockPackages());
const refused = refusedPackages(packages, ALLOWED_OUTSIDE_BUILD);

if (refused.length > 0) {
  console.error(
    `Packages with a licence that is not allowed:\n${refused.join("\n")}`,
  );
  process.exitCode = 1;
} else {
  console.log(
    `Licences in package-lock.json are allowed (${Object.keys(packages).length} packages checked).`,
  );
}
