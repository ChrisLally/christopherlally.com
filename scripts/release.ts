import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { compareVersions, nextVersion, parseVersion } from "../packages/date-version/src/index.ts";

function previousVersion(name: string): string | undefined {
  const result = spawnSync("npm", ["view", name, "versions", "--json", "--prefer-online"], {
    encoding: "utf8",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    if (result.stdout && JSON.parse(result.stdout).error?.code === "E404") return undefined;
    throw new Error(result.stderr || "Cannot read npm version history");
  }
  const versions: unknown = JSON.parse(result.stdout);
  if (!Array.isArray(versions) || !versions.length) throw new Error("Missing npm version history");
  for (const version of versions) {
    const { base, channel } = parseVersion(version);
    if (base !== "0.0.0" || channel !== undefined)
      throw new Error(`Unexpected published version for ${name}: ${version}`);
  }
  return versions.sort(compareVersions).at(-1);
}

function release() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { "dry-run": { type: "boolean" }, help: { type: "boolean", short: "h" } },
  });
  const usage = "Usage: pnpm release <package> [--dry-run]";
  if (values.help) return console.log(usage);
  const [tool] = positionals;
  if (positionals.length !== 1 || !/^[a-z][a-z0-9-]*$/.test(tool)) throw new Error(usage);
  const dir = join("packages", tool);
  const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  if (pkg.name !== `@chrislally/${tool}` || pkg.version !== "0.0.0" || pkg.private !== true)
    throw new Error(
      `Unexpected manifest for ${tool}. Keep the private workspace version at 0.0.0.`,
    );

  const paths = [...new Set([dir, "packages/date-version"])];
  execFileSync(
    "vp",
    [
      "lint",
      "--type-aware",
      "--type-check",
      "scripts/release.ts",
      ...paths.map((path) => path + "/src"),
    ],
    { stdio: "inherit" },
  );
  execFileSync("vp", ["test", "run", ...paths.map((path) => path + "/src/")], { stdio: "inherit" });
  const version = nextVersion(previousVersion(pkg.name));
  console.log(`${values["dry-run"] ? "Previewing" : "Publishing"} ${pkg.name}@${version}`);

  // The CLIs bundle package.json, so stage the version before compiling.
  const stage = mkdtempSync(join(process.cwd(), ".release-"));
  try {
    cpSync(join(dir, "src"), join(stage, "src"), { recursive: true });
    copyFileSync(join(dir, "README.md"), join(stage, "README.md"));
    copyFileSync("LICENSE", join(stage, "LICENSE"));
    const manifest = join(stage, "package.json");
    pkg.version = version;
    delete pkg.private;
    delete pkg.devDependencies;
    writeFileSync(manifest, JSON.stringify(pkg, null, 2) + "\n");
    execFileSync("npm", ["run", "build"], { cwd: stage, stdio: "inherit" });
    delete pkg.scripts;
    writeFileSync(manifest, JSON.stringify(pkg, null, 2) + "\n");
    const reported = execFileSync(process.execPath, [pkg.bin[tool], "--version"], {
      cwd: stage,
      encoding: "utf8",
    }).trim();
    if (reported !== version) throw new Error(`Built CLI reports ${reported}, expected ${version}`);
    execFileSync(
      "npm",
      [
        "publish",
        "--access",
        "public",
        "--tag",
        "latest",
        ...(values["dry-run"] ? ["--dry-run"] : []),
      ],
      { cwd: stage, stdio: "inherit" },
    );
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

try {
  release();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
