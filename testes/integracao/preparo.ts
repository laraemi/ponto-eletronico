import dotenv from "dotenv";

dotenv.config({ quiet: true });
// Os testes nunca tocam no banco de uso normal.
for (const v of ["DATABASE_URL", "DATABASE_URL_DONO"]) {
  const u = new URL(process.env[v]!);
  u.pathname = "/ponto_teste";
  process.env[v] = u.href;
}
