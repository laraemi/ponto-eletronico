import path from "node:path";
import { defineConfig } from "vitest/config";

const alias = { "@": path.resolve(import.meta.dirname, "src") };
export default defineConfig({
  test: {
    projects: [
      { resolve: { alias }, test: { name: "unidade", include: ["testes/unidade/**/*.test.ts"] } },
      { resolve: { alias }, test: { name: "integracao", include: ["testes/integracao/**/*.test.ts"], setupFiles: ["testes/integracao/preparo.ts"], testTimeout: 20_000 } },
    ],
  },
});
