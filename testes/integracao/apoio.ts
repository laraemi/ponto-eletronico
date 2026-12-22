import { randomUUID } from "node:crypto";
import type { Perfil } from "@/generated/prisma/enums";
import type { Db } from "@/lib/db";
import { gerarHashSenha } from "@/lib/senha";
import type { Operador } from "@/servicos/usuarios";

export const SENHA = "Cavalo#Azul77";
export const origem = { ip: "127.0.0.1", navegador: "teste" };

/** Cada teste usa a própria organização, então podem rodar juntos. */
export async function cenario(db: Db) {
  const senhaHash = await gerarHashSenha(SENHA);
  const org = await db.organizacao.create({ data: { nome: `Teste ${randomUUID()}` } });
  const criar = (perfil: Perfil) =>
    db.usuario.create({ data: { organizacaoId: org.id, nome: `Pessoa ${perfil}`, email: `${randomUUID()}@teste.local`, perfil, senhaHash } });
  const operador = (u: { id: string; nome: string; perfil: Perfil }): Operador => ({ ...origem, usuarioId: u.id, organizacaoId: org.id, nome: u.nome, perfil: u.perfil });
  return { org, criar, operador };
}
