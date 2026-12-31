// Astro runs bundled scripts only once, even when a route is revisited.
export function onPage(selector: string, mount: (element: HTMLElement) => () => void) {
  let dispose: (() => void) | undefined;

  function start() {
    const element = document.querySelector<HTMLElement>(selector);
    if (element && !dispose) dispose = mount(element);
  }

  function stop() {
    dispose?.();
    dispose = undefined;
  }

  document.addEventListener("astro:before-swap", stop);
  document.addEventListener("astro:after-swap", start);
  start();

  return () => {
    document.removeEventListener("astro:before-swap", stop);
    document.removeEventListener("astro:after-swap", start);
    stop();
  };
}
