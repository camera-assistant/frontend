/**
 * Copies the server's TypeScript schema into packages/api.
 *
 * Usage: node scripts/sync-schema.ts <path to a checkout of camera-assistant/camera-assistant>
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const schema = "crates/ca-public/schema/api.ts";
const target = new URL("../packages/api/src/schema.ts", import.meta.url);
const checkout = process.argv[2];

if (!checkout) {
  console.error("Usage: npm run sync-schema -- <path to a server checkout>");
  process.exitCode = 1;
} else if (git(checkout, "status", "--porcelain", "--", schema)) {
  console.error(`${schema} has uncommitted changes in ${checkout}.`);
  process.exitCode = 1;
} else {
  const commit = git(checkout, "rev-parse", "HEAD");
  writeFileSync(
    target,
    `// Copied from camera-assistant/camera-assistant at ${commit} by scripts/sync-schema.ts.\n` +
      readFileSync(join(checkout, schema), "utf8"),
  );
  console.log(`Copied ${schema} at ${commit}.`);
}

function git(directory: string, ...args: string[]): string {
  return execFileSync("git", ["-C", directory, ...args], {
    encoding: "utf8",
  }).trim();
}
