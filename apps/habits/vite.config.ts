import { viteDefine } from "@sth-life/framework/client/BuildId.ts"
import { liveStoreWorkerDeps } from "@sth-life/framework/client/api/workerDeps.ts"
import { foldkit } from "@foldkit/vite-plugin"
import stylex from "@stylexjs/unplugin/vite"
import { defineConfig, loadEnv } from "vite"

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", ["DEV_", "STH_LIFE_"])
  const server = env["DEV_SERVER"] ?? "http://127.0.0.1:3000"

  return {
    plugins: [foldkit(), stylex({ devMode: "full" })],
    define: viteDefine(env["STH_LIFE_COMMIT"]),
    build: { outDir: "dist/client", emptyOutDir: true, target: "es2022" },
    worker: { format: "es" },
    optimizeDeps: { exclude: ["@livestore/wa-sqlite"], include: [...liveStoreWorkerDeps] },
    server: {
      port: Number(env["DEV_PORT"] ?? "5173"),
      proxy: {
        "/rpc": server,
        "/sync": server,
        "/auth": server,
        "/mcp": server,
        "/healthz": server,
        "/time-travel": server,
        "/otel": server
      }
    }
  }
})
