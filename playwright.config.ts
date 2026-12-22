import dotenv from "dotenv";
import { defineConfig } from "@playwright/test";

dotenv.config({ quiet: true });
for (const v of ["DATABASE_URL", "DATABASE_URL_DONO"]) {
  const u = new URL(process.env[v]!);
  u.pathname = "/ponto_teste";
  process.env[v] = u.href;
}
process.env.APP_URL = "http://localhost:3100";

export default defineConfig({
  testDir: "testes/e2e",
  fullyParallel: true,
  workers: 3,
  timeout: 30_000,
  reporter: "list",
  use: { baseURL: "http://localhost:3100", channel: process.platform === "win32" ? "msedge" : undefined, locale: "pt-BR", trace: "retain-on-failure" },
  webServer: { command: "node node_modules/next/dist/bin/next start -p 3100", url: "http://localhost:3100/api/hora", reuseExistingServer: false, env: { ...process.env } as Record<string, string> },
});
