// No Windows, abrir a pasta como "c:\" (e não "C:\") faz o Vitest carregar duas cópias de si mesmo.
// Este atalho normaliza a pasta antes de chamá-lo.
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";

const cwd = realpathSync.native(process.cwd()).replace(/^[a-z]:/, (d) => d.toUpperCase());
const r = spawnSync(process.execPath, [`${cwd}/node_modules/vitest/vitest.mjs`, ...process.argv.slice(2)], { cwd, stdio: "inherit" });
process.exit(r.status ?? 1);
