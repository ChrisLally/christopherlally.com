export interface VersionOptions {
  base?: string;
  channel?: string;
  number?: number;
  now?: Date;
}

const basePattern = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
const channelPattern = /^[0-9A-Za-z-]+$/;

function utcDay(now: Date) {
  return now.toISOString().slice(0, 10).replaceAll("-", "");
}

function validate(base: string, channel: string | undefined, number: number) {
  if (!basePattern.test(base)) throw new Error("Expected a major.minor.patch base");
  if (channel !== undefined && (!channelPattern.test(channel) || /^0\d+$/.test(channel)))
    throw new Error("Expected a single SemVer channel identifier");
  if (!Number.isSafeInteger(number) || number < 1)
    throw new Error("Expected a positive safe integer release number");
}

export function parseVersion(version: string) {
  const match = /^([\d.]+)-(?:([^.]+)\.)?([1-9]\d{7})\.([1-9]\d*)$/.exec(version);
  if (!match) throw new Error(`Invalid date version: ${version}`);
  const [, base, channel, day, counter] = match;
  const number = Number(counter);
  validate(base, channel, number);
  const date = new Date(`${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6)}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || utcDay(date) !== day)
    throw new Error(`Invalid UTC date: ${day}`);
  return { base, channel, day, number };
}

export function nextVersion(previous?: string, options: VersionOptions = {}) {
  const last = previous === undefined || previous === "0.0.0" ? undefined : parseVersion(previous);
  const base = options.base ?? last?.base ?? "0.0.0";
  const channel = options.channel ?? last?.channel;
  const number = options.number ?? (last?.number ?? 0) + 1;
  validate(base, channel, number);
  const day = utcDay(options.now ?? new Date());
  if (!/^[1-9]\d{7}$/.test(day))
    throw new Error("Expected a four-digit UTC year from 1000 to 9999");
  if (last && day < last.day) throw new Error("Previous version is ahead of the UTC clock");
  if (last && number <= last.number) throw new Error("Release number must increase");
  const next = `${base}-${channel === undefined ? "" : channel + "."}${day}.${number}`;
  if (last && previous !== undefined && compareVersions(next, previous) <= 0)
    throw new Error("New version must have higher SemVer precedence");
  return next;
}

// Numeric SemVer identifiers precede text and compare by magnitude.
function compareIdentifier(a: string, b: string) {
  const numericA = /^\d+$/.test(a);
  const numericB = /^\d+$/.test(b);
  if (numericA !== numericB) return numericA ? -1 : 1;
  if (numericA && a.length !== b.length) return a.length < b.length ? -1 : 1;
  return a === b ? 0 : a < b ? -1 : 1;
}

export function compareVersions(a: string, b: string) {
  const identifiers = (version: string) => {
    const { base, channel, day, number } = parseVersion(version);
    return [...base.split("."), ...(channel === undefined ? [] : [channel]), day, String(number)];
  };
  const left = identifiers(a);
  const right = identifiers(b);
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    const order = compareIdentifier(left[i], right[i]);
    if (order) return order;
  }
  return left.length - right.length;
}
