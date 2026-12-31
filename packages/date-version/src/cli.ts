#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import pkg from "../package.json" with { type: "json" };
import { nextVersion } from "./index.ts";

const help = `Usage: date-version next [previous] [options]
       date-version bump <manifest.json> [options]

Print the next UTC version. Bump also updates the manifest's version.

  --base VERSION   Major.minor.patch (initially 0.0.0)
  --channel NAME   Single prerelease identifier, e.g. nightly
  --number N       Explicit increasing release number (default: previous + 1)
  -h, --help       Show this help
  -v, --version    Print the package version`;

function run() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h" },
      version: { type: "boolean", short: "v" },
      base: { type: "string" },
      channel: { type: "string" },
      number: { type: "string" },
    },
  });
  if (values.help) return help;
  if (values.version) return pkg.version;
  const [command, input] = positionals;
  if (positionals.length > 2) throw new Error(help);
  if (values.number !== undefined && !/^[1-9]\d*$/.test(values.number))
    throw new Error("--number must be a positive decimal integer");
  const options = {
    base: values.base,
    channel: values.channel,
    number: values.number === undefined ? undefined : Number(values.number),
  };
  if (command === "next") return nextVersion(input, options);
  if (command !== "bump" || !input) throw new Error(help);
  const source = readFileSync(input, "utf8");
  const manifest: unknown = JSON.parse(source);
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest))
    throw new Error("Expected a JSON object");
  const previous = "version" in manifest ? manifest.version : undefined;
  if (previous !== undefined && typeof previous !== "string")
    throw new Error("Expected a string version");
  const version = nextVersion(previous, options);
  const indent = source.match(/\n([ \t]+)"/)?.[1] ?? 2;
  writeFileSync(input, JSON.stringify({ ...manifest, version }, null, indent) + "\n");
  return version;
}

try {
  console.log(run());
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
