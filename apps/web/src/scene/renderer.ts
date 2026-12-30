import { getMoonIllumination, getPosition } from "suncalc";
import { createTraffic } from "./boston/traffic";
import { camera, reduced } from "./camera";
import { flight } from "./flights";
import { compile } from "./program";
import { shaders } from "./shaders";

const cities = {
  boston: { latitude: 42.3601, longitude: -71.0589 },
  nepal: { latitude: 27.7172, longitude: 85.324 },
};
const midpoint = (cities.nepal.longitude + cities.boston.longitude) / 2;

function clock(footer: HTMLElement, id: keyof typeof cities) {
  const time = footer.querySelector<HTMLTimeElement>(`.${id} time`)!;
  const display = new Intl.DateTimeFormat("en-US", {
    timeZone: time.dataset.zone,
    hour: "numeric",
    minute: "2-digit",
  });
  const local = new Intl.DateTimeFormat("en-GB", {
    timeZone: time.dataset.zone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const schedule = new Float32Array(4);
  let lastMinute = Number.NaN;
  let localHour = 0;
  const { latitude, longitude } = cities[id];
  const sun = new Float32Array(2);
  return {
    sun,
    schedule,
    update(date: Date) {
      // Both landscape layers need both cities' civil time, independent of the camera.
      const minute = Math.floor(date.getTime() / 60_000);
      if (minute !== lastMinute) {
        lastMinute = minute;
        const parts = Object.fromEntries(
          local.formatToParts(date).map(({ type, value }) => [type, Number(value)]),
        );
        const day = Date.UTC(parts.year, parts.month - 1, parts.day) / 86_400_000;
        localHour = parts.hour + parts.minute / 60;
        // Blend neighboring dates over the hour centered on local midnight.
        const first = localHour < 0.5 ? day - 1 : day;
        schedule[1] = (first * 0.61803398875) % 1;
        schedule[2] = ((first + 1) * 0.61803398875) % 1;
      }
      const hour = localHour + (date.getTime() / 60_000 - minute) / 60;
      schedule[0] = hour;
      schedule[3] = hour < 0.5 ? hour + 0.5 : Math.max(0, hour - 23.5);
      time.dateTime = date.toISOString();
      time.textContent = display.format(date).padStart(8, "\u2007");
      const altitude = getPosition(date, latitude, longitude).altitude;
      const progress = Math.max(0, Math.min(1, (altitude + 8) / 21));
      const light = progress * progress * (3 - 2 * progress);
      document.documentElement.style.setProperty(`--${id}-light`, `${light * 100}%`);
      sun.set([altitude, light]);
    },
  };
}

export function mountScene(footer: HTMLElement) {
  const events = new AbortController();
  const { signal } = events;
  const lunarLight = new Float32Array(2);
  const bodies = new Float32Array(4);
  // Start ambient motion mid-cycle without shifting either city clock.
  const phase = Math.random() * 600;
  const flock = flight("flock");
  const plane = flight("plane");
  const lanes = Float32Array.from({ length: 4 }, () => Math.random());
  const traffic = createTraffic(lanes);
  const clocks = { boston: clock(footer, "boston"), nepal: clock(footer, "nepal") };
  let frame = 0;
  let last = 0;
  let date = new Date();
  let view = camera(innerWidth / innerHeight);

  // Separate transparent layers preserve the dot edges and let the sky
  // stay cached while only the foreground objects are moving.
  function layer(id: keyof typeof shaders) {
    const canvas = footer.querySelector<HTMLCanvasElement>(`#${id}`)!;
    const sky = id === "sky";
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: !sky });
    if (!gl) {
      return;
    }
    const { vertex, fragment } = shaders[id];
    function setup() {
      if (!gl) {
        return;
      }
      const program = compile(gl, vertex, fragment);
      if (!program) {
        return;
      }
      if (!sky) {
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      }
      const uniform = (name: string) => gl.getUniformLocation(program, name);
      return {
        program,
        uniform,
        cars: uniform("cars[0]"),
        flock: uniform("flock[0]"),
        plane: uniform("plane[0]"),
        time: uniform("time"),
        bodies: uniform("bodies"),
        lunarLight: uniform("lunarLight"),
        bostonSchedule: uniform("bostonSchedule"),
        nepalSchedule: uniform("nepalSchedule"),
        sun: uniform("sunPosition"),
      };
    }
    let shader = setup();
    let count = 3;
    canvas.addEventListener(
      "webglcontextlost",
      (event) => {
        event.preventDefault();
        shader = undefined;
      },
      { signal },
    );
    canvas.addEventListener(
      "webglcontextrestored",
      () => {
        shader = setup();
        refresh();
      },
      { signal },
    );
    return {
      resize(page: DOMRect, cols: number, rows: number) {
        if (!shader || !gl) {
          return;
        }
        const { uniform } = shader;
        const scale = Math.min(devicePixelRatio, 2) * (footer.clientWidth / page.width);
        const box = canvas.getBoundingClientRect();
        canvas.width = Math.max(1, Math.round(box.width * scale));
        canvas.height = Math.max(1, Math.round(box.height * scale));
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(uniform("resolution"), canvas.width, canvas.height);
        gl.uniform1f(uniform("portrait"), view.portrait);
        gl.uniform1f(uniform("pageAspect"), page.width / page.height);
        if (id === "sky") {
          gl.uniform1f(uniform("horizon"), view.horizon);
          return;
        }
        if (id === "boston") {
          gl.uniform4fv(uniform("lanes"), lanes);
        }
        const pose = view[id];
        const layerCols = Math.round((cols * box.width) / page.width);
        count = layerCols * rows;
        gl.uniform2f(uniform("ascii_samples"), layerCols, rows);
        gl.uniform4f(uniform("camera"), pose.height, view.lens, view.horizon, view.shore);
        gl.uniform4f(
          uniform("framing"),
          pose.center,
          pose.depth,
          view.mountains.center,
          view.mountains.scale,
        );
        gl.uniform4f(
          uniform("span"),
          (box.left - page.left) / page.width,
          (page.bottom - box.bottom) / page.height,
          box.width / page.width,
          box.height / page.height,
        );
      },
      draw(seconds: number) {
        if (!shader || !gl) {
          return;
        }
        gl.uniform4fv(shader.bodies, bodies);
        gl.uniform2fv(shader.lunarLight, lunarLight);
        if (id === "boston") {
          gl.uniform4fv(shader.cars, traffic(seconds, clocks.boston.schedule[0]));
          gl.uniform4fv(shader.flock, flock(seconds, view.portrait));
          gl.uniform4fv(shader.plane, plane(seconds, view.portrait));
        }
        if (id !== "sky") {
          gl.uniform4fv(shader.bostonSchedule, clocks.boston.schedule);
          gl.uniform4fv(shader.nepalSchedule, clocks.nepal.schedule);
          gl.uniform2fv(shader.sun, clocks[id].sun);
          gl.uniform1f(shader.time, seconds);
          gl.clear(gl.COLOR_BUFFER_BIT);
        }
        gl.drawArrays(sky ? gl.TRIANGLES : gl.POINTS, 0, count);
      },
      dispose() {
        if (shader) {
          gl?.deleteProgram(shader.program);
        }
      },
    };
  }

  const sky = layer("sky");
  const background = layer("boston");
  const foreground = layer("nepal");

  function paint(now: number) {
    const seconds = phase + (reduced.matches ? 0 : now / 1000);
    background?.draw(seconds);
    foreground?.draw(seconds);
  }

  function render(next: Date) {
    date = next;
    const { arc, portrait } = view;
    // Follow the shorter arc toward Boston noon as the sky narrows.
    // Add one turn before blending so the sun never travels a day backwards.
    const turn =
      date.getTime() / 86_400_000 +
      (midpoint / 360 + 0.5) * (1 - portrait) +
      (1 + cities.boston.longitude / 360) * portrait;
    const sun = turn - Math.floor(turn);
    const moon = (sun + 0.5) % 1;
    bodies.set([sun, arc(sun), moon, arc(moon)]);
    // The date sets the illuminated area. The sky shader aims it toward the sun.
    const { fraction } = getMoonIllumination(date);
    const facing = 2 * fraction - 1;
    lunarLight.set([Math.sqrt(Math.max(0, 1 - facing * facing)), facing]);
    clocks.boston.update(date);
    clocks.nepal.update(date);
    sky?.draw(0);
    last = performance.now();
    paint(last);
  }

  function animate(now: number) {
    frame = requestAnimationFrame(animate);
    const interval = 1000 / 24;
    if (now - last < interval) {
      return;
    }
    last = now - ((now - last) % interval);
    paint(now);
  }

  function refresh() {
    cancelAnimationFrame(frame);
    if (document.hidden) {
      return;
    }
    const page = footer.getBoundingClientRect();
    if (!page.width || !page.height) {
      return;
    }
    // Size the grid in layout pixels even while the profile scales the page.
    const { clientWidth: width, clientHeight: height } = footer;
    view = camera(width / height);
    const cell = Math.max(2, Math.min(6, height / view.rows));
    const cols = Math.max(1, Math.round(width / cell));
    const rows = Math.max(1, Math.round(height / cell));
    // Snap the foreground edge to the same dot grid as the river below it.
    const bank = footer.querySelector<HTMLElement>(".nepal")!;
    bank.style.width = `${(Math.round(view.foreground * cols) * width) / cols}px`;
    for (const pass of [sky, background, foreground]) {
      pass?.resize(page, cols, rows);
    }
    render(date);
    if (!reduced.matches) {
      frame = requestAnimationFrame(animate);
    }
  }

  const observer = new ResizeObserver(refresh);
  observer.observe(footer);
  document.addEventListener("visibilitychange", refresh, { signal });
  reduced.addEventListener("change", refresh, { signal });
  refresh();
  return {
    render,
    dispose() {
      observer.disconnect();
      events.abort();
      cancelAnimationFrame(frame);
      for (const pass of [sky, background, foreground]) {
        pass?.dispose();
      }
    },
  };
}
