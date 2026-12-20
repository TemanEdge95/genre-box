import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** Raise the minor number by 0.1: 1.0.0 becomes 1.1.0. */
export function nextAppVersion(version: string): string {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) throw new Error(`Unsupported app version: ${version}`);
  return `${match[1]}.${Number(match[2]) + 1}.0`;
}

/** Write the next version into src/app/version.ts and package.json. */
export async function bumpAppVersion(root: string): Promise<string> {
  const versionPath = join(root, "src/app/version.ts");
  const packagePath = join(root, "package.json");
  const versionSource = await readFile(versionPath, "utf8");
  const current = /APP_VERSION = "([^"]+)"/.exec(versionSource)?.[1];
  if (!current) throw new Error("APP_VERSION is missing from src/app/version.ts");
  const next = nextAppVersion(current);
  await writeFile(versionPath, versionSource.replace(`APP_VERSION = "${current}"`, `APP_VERSION = "${next}"`));
  const pkg = JSON.parse(await readFile(packagePath, "utf8")) as { version?: string };
  pkg.version = next;
  await writeFile(packagePath, `${JSON.stringify(pkg, null, 2)}\n`);
  return next;
}

const entry = process.argv[1] ? fileURLToPath(import.meta.url) === process.argv[1] : false;
if (entry) {
  const next = await bumpAppVersion(process.cwd());
  process.stdout.write(`${next}\n`);
}
