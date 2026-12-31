#!/usr/bin/env node
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import pkg from "../package.json" with { type: "json" };
import { sync } from "./sync.ts";

const help = `Usage: fork-sync [options] [upstream-commit]

Merge upstream into the configured fork and push to origin.

  --audit          Report committed fork divergence and upstream overlap
  --check          Preview incoming changes without merging or pushing
  --finish         Complete a stopped sync after staging resolutions
  --abort          Abort a pending fork-sync merge
  --skip-checks    Skip the configured check command
  -C, --cwd DIR    Target checkout (default: current directory)
  --config FILE    Trusted config relative to the calling directory
  -h, --help       Show this help
  -v, --version    Print the package version`;

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h" },
      version: { type: "boolean", short: "v" },
      cwd: { type: "string", short: "C" },
      config: { type: "string" },
      audit: { type: "boolean" },
      check: { type: "boolean" },
      finish: { type: "boolean" },
      abort: { type: "boolean" },
      "skip-checks": { type: "boolean" },
    },
  });
  if (values.help) console.log(help);
  else if (values.version) console.log(pkg.version);
  else {
    if (
      [values.audit, values.check, values.finish, values.abort].filter(Boolean).length > 1 ||
      positionals.length > 1 ||
      ((values.abort || values.finish) && positionals.length) ||
      ((values.audit || values.abort || values.check) && values["skip-checks"])
    )
      throw Error("Incompatible arguments. See fork-sync --help.");
    const root = resolve(values.cwd ?? ".");
    await sync(
      root,
      values.config ? resolve(values.config) : resolve(root, "fork-sync.config.ts"),
      values,
      positionals[0],
    );
  }
} catch (error) {
  console.error("fork-sync:", error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
