import { satteri } from "@astrojs/markdown-satteri";
import { fileURLToPath } from "node:url";
import fumadocs from "@fumadocs/astro";
import tailwindcss from "@tailwindcss/vite";
import { execFileSync, spawn } from "node:child_process";
import { defineConfig } from "astro/config";

const port = 34_173;
const host = "127.0.0.1";

function status(...args) {
  return JSON.parse(execFileSync("tailscale", [...args, "status", "--json"], { encoding: "utf8" }));
}

export default defineConfig({
  site: "https://christopherlally.com",
  prefetch: { prefetchAll: true, defaultStrategy: "hover" },
  markdown: {
    // The docs layout renders the README title above the description.
    processor: satteri({
      mdastPlugins: [
        ({ fileURL }) =>
          fileURL?.pathname.endsWith("/README.md")
            ? {
                name: "tool-page-title",
                heading(node, ctx) {
                  if (node.depth === 1) ctx.replaceNode(node, { type: "text", value: "" });
                },
              }
            : undefined,
      ],
    }),
    shikiConfig: { themes: { light: "github-light", dark: "github-dark" }, defaultColor: false },
  },
  devToolbar: { enabled: false },
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      dedupe: ["react", "react-dom", "fumadocs-core", "@fumadocs/astro", "astro"],
      alias: {
        "~": fileURLToPath(new URL("./src", import.meta.url)),
        "@": fileURLToPath(new URL("../../packages/ui", import.meta.url)),
      },
    },
  },
  integrations: [
    fumadocs({ collections: { docs: { dir: "content/docs" }, ui: { dir: "../../packages/ui" } } }),
    {
      name: "tailscale",
      hooks: {
        "astro:config:setup"({ command, updateConfig }) {
          if (command === "dev") {
            updateConfig(tailscale());
          }
        },
      },
    },
  ],
});

function tailscale() {
  if (process.platform === "darwin") {
    execFileSync("open", ["-g", "-a", "Tailscale"]);
  }
  let state = status();
  if (state.BackendState !== "Running") {
    execFileSync("tailscale", ["up"], { stdio: "inherit" });
    state = status();
  }
  const hostname = state.Self?.DNSName?.replace(/\.$/, "");
  if (!hostname || state.BackendState !== "Running") {
    throw new Error("Tailscale must be connected and have a DNS name.");
  }
  if (status("serve").TCP?.[port]) {
    throw new Error(`Tailscale Serve port ${port} is already in use.`);
  }

  return {
    server: { host, port, allowedHosts: [hostname] },
    vite: {
      server: { strictPort: true },
      plugins: [
        {
          name: "tailscale-serve",
          configureServer(server) {
            // Only publish after Vite has successfully bound the local port.
            server.httpServer.once("listening", () => {
              const route = spawn(
                "tailscale",
                ["serve", `--https=${port}`, `http://${host}:${port}`],
                { stdio: "inherit", detached: process.platform !== "win32" },
              );
              // The macOS CLI wraps the actual process in a shell. Stop both.
              let stopping = false;
              function stop() {
                if (stopping || !route.pid) {
                  return;
                }
                stopping = true;
                if (process.platform === "win32") {
                  route.kill();
                } else {
                  try {
                    process.kill(-route.pid, "SIGTERM");
                  } catch (error) {
                    if (error.code !== "ESRCH") {
                      throw error;
                    }
                  }
                }
              }
              process.once("exit", stop);
              server.httpServer.once("close", stop);
              route.once("error", (error) => server.config.logger.error(error.message));
              route.once("close", () => {
                process.off("exit", stop);
                server.httpServer.off("close", stop);
                if (!stopping && server.httpServer.listening) {
                  server.config.logger.error(
                    "Tailscale Serve stopped. The site is only available locally.",
                  );
                }
              });
            });
          },
        },
      ],
    },
  };
}
