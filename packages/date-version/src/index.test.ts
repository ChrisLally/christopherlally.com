import { expect, it } from "vite-plus/test";
import { compareVersions, nextVersion, parseVersion } from "./index.ts";

const now = new Date("2027-01-01T00:30:00+01:00");

it("starts new streams at one and increments across UTC dates", () => {
  expect(nextVersion(undefined, { now })).toBe("0.0.0-20261231.1");
  expect(nextVersion("0.0.0", { now })).toBe("0.0.0-20261231.1");
  expect(nextVersion("0.0.0-20261230.99", { now })).toBe("0.0.0-20261231.100");
});

it("accepts an explicit CI run number and preserves the base and channel", () => {
  const version = nextVersion(undefined, { now, base: "0.1.18", channel: "nightly", number: 6774 });
  expect(version).toBe("0.1.18-nightly.20261231.6774");
  expect(nextVersion(version, { now })).toBe("0.1.18-nightly.20261231.6775");
  expect(nextVersion(version, { now, base: "0.1.19", number: 6780 })).toBe(
    "0.1.19-nightly.20261231.6780",
  );
});

it("rejects clock rollback, counter reuse, overflow and decreasing precedence", () => {
  expect(() => nextVersion("0.0.0-20270101.1", { now })).toThrow(/clock/);
  expect(() => nextVersion("0.0.0-20261230.4", { now, number: 4 })).toThrow(/increase/);
  expect(() => nextVersion("0.0.0-20261230.9007199254740991", { now })).toThrow(/safe integer/);
  expect(() => nextVersion("1.0.0-20261230.1", { now, base: "0.1.0" })).toThrow(/precedence/);
});

it.each([
  "1.0.0",
  "0.0.0-20260229.1",
  "0.0.0-20261301.1",
  "0.0.0-20261201.01",
  "0.0.0-20261201.0",
  "01.0.0-20261201.1",
  "0.0.0-01.20261201.1",
  "0.0.0-bad_name.20261201.1",
])("rejects %s", (value) => {
  expect(() => parseVersion(value)).toThrow(/Invalid|Expected/);
});

it("orders numeric components numerically and text channels lexically", () => {
  const versions = [
    "0.0.2-20240229.9",
    "0.0.2-20240229.10",
    "0.0.2-beta.20240229.1",
    "0.0.2-rc-1.20240229.1",
    "0.0.10-20240229.1",
  ];
  expect([...versions].reverse().sort(compareVersions)).toEqual(versions);
  expect(compareVersions(versions[0], versions[0])).toBe(0);
});
