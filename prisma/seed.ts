import "dotenv/config";
import { criarDb } from "../src/lib/db";
import { gerarHashSenha } from "../src/lib/senha";

if (process.env.NODE_ENV === "production") throw new Error("Dados fictícios não podem ser criados em produção.");

const db = criarDb();
const usuarios = [
  { nome: "Alice Administradora", email: "admin@demo.com.br", perfil: "ADMIN" },
  { nome: "Renata do RH", email: "rh@demo.com.br", perfil: "RH" },
  { nome: "Gustavo Gestor", email: "gestor@demo.com.br", perfil: "GESTOR" },
  { nome: "Fernanda Funcionária", email: "funcionario@demo.com.br", perfil: "FUNCIONARIO" },
] as const;

try {
  if (await db.organizacao.count()) {
    console.log("Dados fictícios já existem; nada foi alterado.");
  } else {
    const senhaHash = await gerarHashSenha("Ponto@Demo2026");
    await db.organizacao.create({
      data: {
        nome: "Grupo Horizonte (fictício)",
        empresas: {
          create: {
            razaoSocial: "Horizonte Serviços Fictícios S.A.",
            cnpj: "11222333000181",
            estabelecimentos: {
              create: [
                { nome: "Matriz São Paulo", cnpj: "11222333000181", municipio: "São Paulo", uf: "SP" },
                { nome: "Filial Rio de Janeiro", cnpj: "11222333000262", municipio: "Rio de Janeiro", uf: "RJ" },
              ],
            },
          },
        },
        usuarios: { create: usuarios.map((u) => ({ ...u, senhaHash })) },
      },
    });
    console.log("\nUsuários de teste (senha de todos: Ponto@Demo2026):");
    for (const u of usuarios) console.log(`  ${u.perfil.padEnd(12)} ${u.email}`);
  }
} finally {
  await db.$disconnect();
}
