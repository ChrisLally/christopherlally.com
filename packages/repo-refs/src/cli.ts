#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import pkg from "../package.json" with { type: "json" };
import { syncRefs } from "./index.ts";

const help = `Usage: repo-refs [--repo ID] [--dry-run] [-C DIR]

Sync repo-refs.json into .repos/ for local inspection.

  --repo ID      Sync one configured reference
  --dry-run      Print the plan without fetching or writing files
  -C, --cwd DIR  Project directory (default: current directory)
  -h, --help     Show this help
  -v, --version  Print the package version`;

try {
  const { values } = parseArgs({
    options: {
      help: { type: "boolean", short: "h" },
      version: { type: "boolean", short: "v" },
      cwd: { type: "string", short: "C" },
      repo: { type: "string" },
      "dry-run": { type: "boolean" },
    },
  });
  if (values.help) console.log(help);
  else if (values.version) console.log(pkg.version);
  else {
    const root = values.cwd ?? process.cwd();
    const refs = JSON.parse(readFileSync(join(root, "repo-refs.json"), "utf8"));
    const results = await syncRefs(root, refs, { repo: values.repo, dryRun: values["dry-run"] });
    for (const result of results) {
      const line = `${result.id}: ${result.status} ${result.path} (${result.ref})`;
      if (result.status === "failed") {
        console.error(line, result.error);
        process.exitCode = 1;
      } else console.log(line, "commit" in result ? result.commit.slice(0, 12) : "");
    }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
