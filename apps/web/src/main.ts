import "@fontsource/geist-mono/latin-400.css";
import "@fontsource/geist-mono/latin-500.css";
import "@fontsource/geist-mono/latin-700.css";
import "./style.css";
import { mountScene } from "./scene/renderer";
import { mountTimeline } from "./timeline";

const scene = mountScene(document.querySelector("footer")!);
const stopTimeline = mountTimeline(scene.render);

/* A click on the scene opens the introduction. Drags still move time, and a
   click that closes the dialog does not open it again. */
const menu = document.querySelector<HTMLElement>("#menu")!;
const clicks = new AbortController();
const controls = document.querySelectorAll("header, .timeline");
let press: { x: number; y: number } | undefined;
document.body.addEventListener(
  "pointerdown",
  (event) => {
    const path = event.composedPath();
    const onScene = !Array.from(controls).some((element) => path.includes(element));
    press =
      onScene && !menu.matches(":popover-open")
        ? { x: event.clientX, y: event.clientY }
        : undefined;
  },
  { signal: clicks.signal },
);
document.body.addEventListener(
  "click",
  (event) => {
    if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) < 4) {
      menu.showPopover();
    }
    press = undefined;
  },
  { signal: clicks.signal },
);

import.meta.hot?.dispose(() => {
  clicks.abort();
  stopTimeline();
  scene.dispose();
});
