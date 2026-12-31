import { isAbsolute, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

import type { ForkSyncConfig } from "./index.ts";

function validString(value: unknown): value is string {
  return typeof value === "string" && !!value.trim() && !value.includes("\0");
}

function path(value: string) {
  const name = value.replace(/\/\*\*$/, "");
  if (
    name.split("/").some((part) => !part || [".", "..", ".git"].includes(part.toLowerCase())) ||
    /[\\*?[\]]/.test(name)
  )
    throw Error(`Expected a repository-relative file or directory: ${value}`);
  return name;
}

export async function loadConfig(file: string, root: string) {
  const config: ForkSyncConfig = (await import(pathToFileURL(file).href)).default;
  if (!config || typeof config !== "object")
    throw Error("Export a default fork-sync configuration.");
  for (const [key, value] of Object.entries(config)) {
    if (
      ["upstream", "branch", "destination", "mirror", "install", "check"].includes(key) &&
      validString(value)
    )
      continue;
    if (
      ["references", "watch"].includes(key) &&
      value &&
      Object.getPrototypeOf(value) === Object.prototype &&
      Object.entries(value).every(([k, v]) => validString(k) && validString(v))
    )
      continue;
    if (
      ["owned", "preserve", "forbid", "rejectCollisions", "takeUpstream", "watch"].includes(key) &&
      Array.isArray(value) &&
      value.every(validString)
    )
      continue;
    throw Error(`Invalid or unknown fork-sync option: ${key}`);
  }
  if (!validString(config.upstream) || !validString(config.branch))
    throw Error("Set upstream and branch in the config.");
  const remote = config.upstream.includes("/") ? "upstream" : config.upstream;
  if (!/^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$/.test(remote) || remote === "origin")
    throw Error("Use a separate upstream remote.");
  const destination = config.destination ?? "main";
  if (config.mirror === destination)
    throw Error("Mirror and destination must be different branches.");
  const references = Object.entries(config.references ?? {});
  const preserve = (config.preserve ?? []).map(path);
  const local = relative(root, resolve(file)).split(sep).join("/");
  if (!local.startsWith("../") && !isAbsolute(local)) preserve.push(path(local));
  const takeUpstream = (config.takeUpstream ?? []).map((name) => {
    if (path(name) !== name) throw Error("takeUpstream requires exact files.");
    return name;
  });
  const outputs = new Set<string>();
  for (const [from, to] of references) {
    if (
      path(from) !== from ||
      path(to) !== to ||
      from === to ||
      outputs.has(to) ||
      preserve.some((p) => covers(p, to))
    )
      throw Error(`Invalid reference: ${from} -> ${to}`);
    outputs.add(to);
    preserve.push(from);
  }
  for (const name of [...takeUpstream, ...outputs]) {
    if (
      preserve.some((p) => covers(p, name) || covers(name, p)) ||
      (outputs.has(name) && takeUpstream.includes(name))
    )
      throw Error(`Contradictory file policies for ${name}`);
  }
  return {
    ...config,
    remote,
    destination,
    references,
    owned: (config.owned ?? []).map(path),
    preserve: [...new Set(preserve)],
    takeUpstream,
    forbid: (config.forbid ?? []).map(path),
    rejectCollisions: (config.rejectCollisions ?? []).map(path),
    watch: Array.isArray(config.watch)
      ? config.watch.map((pattern) => [pattern, ""] as const)
      : Object.entries(config.watch ?? {}),
  };
}

export function covers(directory: string, name: string) {
  return directory === name || name.startsWith(directory + "/");
}
