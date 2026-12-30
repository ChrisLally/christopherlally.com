import { reduced } from "./camera";

const between = (low: number, high: number) => low + Math.random() * (high - low);
const sign = () => (Math.random() < 0.5 ? -1 : 1);

function planePath(route: Float32Array) {
  const direction = sign();
  const overhead = Math.random() < 0.24;
  const highSide = sign();
  const altitude = between(0.86, 0.895);
  const rise = between(0.025, 0.055);
  const arc = overhead ? -between(0.01, 0.02) : between(0.027, 0.047);
  const depth = (overhead ? direction * highSide : sign()) * between(0.11, 0.17);

  return (progress: number, portrait: number) => {
    // Perspective makes a nearer plane move faster and appear larger.
    const t = progress / (1 + 2 * depth * (1 - progress));
    const x = 0.5 + direction * (t - 0.5) * (1.3 + 0.3 * portrait);
    const across = Math.max(0, Math.min(1, x));
    const pitch = 1 - 0.55 * portrait;
    const low = overhead ? altitude + (0.925 - altitude) * portrait : altitude;
    const high = overhead ? 1.035 : low + rise * pitch;
    route[0] = x;
    route[1] = (low + high) / 2;
    route[2] = direction;
    route[3] = highSide * (high - low);
    route[4] = arc * pitch;
    route[5] = 1 + depth * direction * (2 * across - 1);
    route[6] = Math.sin(Math.PI * across) * Math.sign(arc);
  };
}

function flockPath(route: Float32Array) {
  const side = sign();
  const climb = sign();
  const height = between(0.73, 0.82);
  const inset = between(0.18, 0.37);
  const bend = between(-0.022, 0.022);
  route[2] = side * climb;
  route[3] = Math.floor(between(2, 6));
  route[6] = between(4.2, 5.4);
  route[7] = between(2.4, 3.6);
  return (progress: number, portrait: number) => {
    // Continue beyond both edges so the whole formation clears the corner.
    const t = 0.5 + climb * (progress - 0.5) * 3;
    const width = inset + 0.09 * portrait;
    route[0] = side > 0 ? width * t : 1 - width * t;
    route[1] = height + (1 - height) * t + bend * Math.sin(Math.PI * t);
    // The formation turns with the tangent, while each bird stays level.
    route[4] = width;
    route[5] = climb * (1 - height + Math.PI * bend * Math.cos(Math.PI * t));
  };
}

// Pick one route per pass. The clock dial never rewinds a flight.
export function flight(kind: "flock" | "plane") {
  const flock = kind === "flock";
  const route = new Float32Array(8);
  const idle = new Float32Array(route.length);
  let start: number | undefined;
  let duration = 0;
  let cycle = 0;
  let path: ReturnType<typeof planePath> | undefined;

  return (seconds: number, portrait: number) => {
    if (reduced.matches) {
      return idle;
    }

    if (start === undefined || seconds >= start + cycle) {
      duration = (flock ? 17 : 33) * between(0.85, 1.15);
      const previousEnd = start === undefined ? undefined : start + cycle;
      cycle = duration + between(35, flock ? 80 : 85);
      // Join anywhere in a pass or its quiet interval, including after a long absence.
      start =
        previousEnd === undefined || seconds >= previousEnd + cycle
          ? seconds - Math.random() * cycle
          : previousEnd;
      path = flock ? flockPath(route) : planePath(route);
    }
    const progress = (seconds - start) / duration;
    if (!path || progress >= 1) {
      return idle;
    }
    path(progress, portrait);
    return route;
  };
}
