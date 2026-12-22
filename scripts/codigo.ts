// Mostra o código de duas etapas de um usuário fictício: npm run codigo -- rh@demo.com.br
import "dotenv/config";
import { decifrar } from "../src/lib/criptografia";
import { criarDb } from "../src/lib/db";
import { codigoAtual } from "../src/lib/totp";

const email = process.argv[2]?.toLowerCase();
if (process.env.BANCO_LOCAL !== "1" || !email?.endsWith("@demo.com.br")) {
  console.error("Uso: npm run codigo -- rh@demo.com.br (somente usuários fictícios, no banco local)");
  process.exit(1);
}
const db = criarDb();
const u = await db.usuario.findUnique({ where: { email } });
console.log(u?.totpSegredo ? `Código de ${u.nome}: ${codigoAtual(decifrar(u.totpSegredo, u.id))}` : "Este usuário ainda não abriu a tela de configuração das duas etapas.");
await db.$disconnect();
