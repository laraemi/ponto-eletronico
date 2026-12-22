// Prepara tudo para rodar: .env, banco, tabelas e dados fictícios. Pode ser repetido sem perder dados.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(raiz);

if (!existsSync(".env")) {
  const senha = () => randomBytes(24).toString("hex");
  const [dono, app] = [senha(), senha()];
  writeFileSync(".env", `# Gerado automaticamente. Contém segredos: não compartilhe nem envie ao GitHub.
BANCO_LOCAL="1"
DATABASE_URL_DONO="postgresql://ponto_dono:${dono}@127.0.0.1:5433/ponto"
DATABASE_URL="postgresql://ponto_app:${app}@127.0.0.1:5433/ponto"
CHAVE_CRIPTOGRAFIA="${randomBytes(32).toString("base64")}"
APP_URL="http://localhost:3000"
`, { mode: 0o600 });
  console.log("Arquivo .env criado.");
}
dotenv.config({ quiet: true });
const { iniciarBanco } = await import("./banco.mjs");
iniciarBanco();

const dono = new URL(process.env.DATABASE_URL_DONO);
const app = new URL(process.env.DATABASE_URL);
const literal = pg.escapeLiteral;
const nome = pg.escapeIdentifier;

async function garantirBanco(banco) {
  const adm = new URL(dono);
  adm.pathname = "/postgres";
  const c = new pg.Client({ connectionString: adm.href });
  await c.connect();
  try {
    const papel = await c.query("select 1 from pg_roles where rolname = 'ponto_app'");
    await c.query(`${papel.rowCount ? "alter" : "create"} role ponto_app login nosuperuser nocreatedb nocreaterole password ${literal(decodeURIComponent(app.password))}`);
    const existe = await c.query("select 1 from pg_database where datname = $1", [banco]);
    if (!existe.rowCount) await c.query(`create database ${nome(banco)}`);
  } finally {
    await c.end();
  }
}

function rodar(args, env = {}) {
  const r = spawnSync(process.execPath, args, { stdio: "inherit", env: { ...process.env, ...env } });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
const prisma = "node_modules/prisma/build/index.js";

// "--teste" prepara um banco separado, usado só pelos testes automatizados.
const teste = process.argv.includes("--teste");
const banco = teste ? "ponto_teste" : dono.pathname.slice(1);
const trocar = (u) => { const n = new URL(u); n.pathname = `/${banco}`; return n.href; };
const env = { DATABASE_URL_DONO: trocar(dono), DATABASE_URL: trocar(app) };

await garantirBanco(banco);
rodar([prisma, "generate"]);
rodar([prisma, "migrate", "deploy"], env);
rodar(["node_modules/tsx/dist/cli.mjs", "prisma/seed.ts"], env);
if (!teste) console.log("\nPronto! Agora rode: npm run dev");
