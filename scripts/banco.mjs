// PostgreSQL local de desenvolvimento, isolado na pasta .pgdata e na porta 5433.
// Uso: node scripts/banco.mjs iniciar | parar
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(raiz, ".env"), quiet: true });

const sistema = { win32: "windows", darwin: "darwin", linux: "linux" }[process.platform];
const bin = path.join(raiz, "node_modules", "@embedded-postgres", `${sistema}-${process.arch}`, "native", "bin");
const exe = (nome) => path.join(bin, process.platform === "win32" ? `${nome}.exe` : nome);
const dados = path.join(raiz, ".pgdata");
const log = path.join(raiz, ".pgdata.log");

const rodando = () => spawnSync(exe("pg_ctl"), ["status", "-D", dados], { stdio: "ignore" }).status === 0;

export function iniciarBanco() {
  if (process.env.BANCO_LOCAL !== "1") return; // banco externo: nada a fazer
  const url = new URL(process.env.DATABASE_URL_DONO);
  if (!existsSync(path.join(dados, "PG_VERSION"))) {
    console.log("Criando o banco de dados local (só na primeira vez)...");
    const arquivoSenha = path.join(raiz, ".pgsenha.tmp");
    writeFileSync(arquivoSenha, decodeURIComponent(url.password), { mode: 0o600 });
    try {
      const r = spawnSync(
        exe("initdb"),
        ["-D", dados, "-U", url.username, `--pwfile=${arquivoSenha}`, "-A", "scram-sha-256", "-E", "UTF8",
          "--locale=C", "--locale-provider=icu", "--icu-locale=pt-BR"],
        { encoding: "utf8" },
      );
      if (r.status !== 0) throw new Error(`Falha ao criar o banco:\n${r.error ?? ""}${r.stdout}${r.stderr}`);
    } finally {
      rmSync(arquivoSenha, { force: true });
    }
  }
  if (rodando()) return;
  const r = spawnSync(
    exe("pg_ctl"),
    ["start", "-w", "-t", "60", "-D", dados, "-l", log, "-o", `-p ${url.port} -c listen_addresses=127.0.0.1 -c timezone=UTC`],
    { stdio: "ignore", windowsHide: true },
  );
  if (r.status !== 0) {
    throw new Error(`O banco não iniciou:\n${existsSync(log) ? readFileSync(log, "utf8").slice(-1500) : r.error}`);
  }
  console.log(`Banco de dados ligado na porta ${url.port}.`);
}

export function pararBanco() {
  if (!existsSync(dados) || !rodando()) return console.log("O banco já estava desligado.");
  spawnSync(exe("pg_ctl"), ["stop", "-D", dados, "-m", "fast", "-w"], { stdio: "inherit" });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === "parar") pararBanco();
  else iniciarBanco();
}
