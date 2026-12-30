import { writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";

// Boston at night, Kathmandu in the morning. Freeze ambient motion for repeatable captures.
const time = new Date("2026-12-29T04:00:00Z");
const browser = await chromium.launch({ channel: "chrome", args: ["--js-flags=--random-seed=42"] });

try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });

  // Resolve the site's root-relative assets from the fresh build without a server.
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== "https://preview.test") {
      return route.abort();
    }
    return route.fulfill({
      path: url.pathname === "/" ? "dist/index.html" : "dist" + url.pathname,
    });
  });
  await page.clock.setFixedTime(time);
  await page.goto("https://preview.test/");
  await page.addStyleTag({ path: "scripts/preview.css" });
  await page.evaluate(async () => {
    const portrait = document.querySelector(".portrait");
    const name = document.querySelector("h1").textContent;
    const domain = document.createElement("small");
    domain.textContent = new URL(document.querySelector('link[rel="canonical"]').href).hostname;
    const card = document.createElement("main");
    card.append(portrait, name, domain);
    document.querySelector("footer").append(card);

    await portrait.querySelector("img").decode();
    await document.fonts.ready;
    for (const canvas of document.querySelectorAll("footer canvas")) {
      const gl = canvas.getContext("webgl2");
      if (!gl?.getParameter(gl.CURRENT_PROGRAM)) {
        throw new Error("Missing scene layer: " + canvas.id);
      }
    }
  });
  const png = await page.screenshot();
  if (errors.length) {
    throw new Error(errors.join("\n"));
  }
  await writeFile("public/preview.png", png);
  await writeFile("dist/preview.png", png);
} finally {
  await browser.close();
}
