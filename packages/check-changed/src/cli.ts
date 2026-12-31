#!/usr/bin/env node
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import pkg from "../package.json" with { type: "json" };
import { changedFiles, selectChecks, runChecks } from "./index.ts";

const help = `Usage: check-changed [base-ref] [--dry-run]

Run checks from check-changed.config.ts for local changes.
Pass a base ref to include committed changes since the merge base.

  --dry-run      Print selected commands without running them
  -h, --help     Show this help
  -v, --version  Print the package version`;
try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h" },
      version: { type: "boolean", short: "v" },
      "dry-run": { type: "boolean" },
    },
  });
  if (values.help) console.log(help);
  else if (values.version) console.log(pkg.version);
  else {
    if (positionals.length > 1) throw Error(help);
    const root = process.cwd();
    const files = changedFiles(root, positionals[0]);
    const config = (await import(pathToFileURL(resolve(root, "check-changed.config.ts")).href))
      .default;
    const checks = selectChecks(files, config);
    console.log(`${files.length} changed files, ${checks.length} selected checks.`);
    const failed = runChecks(root, checks, values["dry-run"]);
    if (failed.length) throw Error("Failed checks: " + failed.join(", "));
  }
} catch (error) {
  console.error("check-changed:", error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
