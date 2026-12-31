import { onPage } from "./lib/on-page";
import { mountScene } from "./scene/renderer";
import { mountTimeline } from "./timeline";

const unmount = onPage("footer[data-landscape]", (footer) => {
  const scene = mountScene(footer);
  const stopTimeline = mountTimeline(scene.render);

  /* A click on the scene opens the introduction. Drags still move time, and a
   click that closes the dialog does not open it again. */
  const menu = document.querySelector<HTMLElement>("#menu")!;
  const clicks = new AbortController();
  let press: { x: number; y: number } | undefined;
  document.body.addEventListener(
    "pointerdown",
    (event) => {
      press =
        event.target === document.body && !menu.matches(":popover-open")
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

  return () => {
    clicks.abort();
    stopTimeline();
    scene.dispose();
  };
});

import.meta.hot?.dispose(unmount);
