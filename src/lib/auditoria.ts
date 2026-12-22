import type { Prisma } from "@/generated/prisma/client";
import type { Db, Tx } from "./db";

export type Origem = { ip: string | null; navegador: string | null };
export type Autor = Origem & { usuarioId: string; organizacaoId: string; nome: string };

/** Nomes legíveis de cada ação auditada. */
export const ACOES = {
  "login.sucesso": "Entrou no sistema",
  "login.falha": "Falha ao entrar",
  "login.segundo_fator_falha": "Código de verificação incorreto",
  "login.codigo_recuperacao": "Entrou com código de recuperação",
  "sessao.encerrada": "Saiu do sistema",
  "sessao.outras_encerradas": "Encerrou as outras sessões",
  "senha.alterada": "Alterou a própria senha",
  "senha.redefinicao_pedida": "Pediu redefinição de senha",
  "senha.redefinida": "Redefiniu a senha pelo link",
  "segundo_fator.ativado": "Ativou a verificação em duas etapas",
  "usuario.criado": "Criou usuário",
  "usuario.alterado": "Alterou usuário",
  "usuario.senha_temporaria": "Gerou senha temporária",
  "usuario.segundo_fator_removido": "Removeu a verificação em duas etapas",
  "permissao.alterada": "Alterou permissão",
} as const;
export type Acao = keyof typeof ACOES;

export async function auditar(
  db: Db | Tx,
  autor: Origem & Partial<Pick<Autor, "usuarioId" | "organizacaoId" | "nome">>,
  acao: Acao,
  extra: { entidade?: string; entidadeId?: string; detalhes?: Prisma.InputJsonValue } = {},
) {
  await db.registroAuditoria.create({
    data: {
      acao,
      organizacaoId: autor.organizacaoId,
      usuarioId: autor.usuarioId,
      autorNome: autor.nome,
      ip: autor.ip,
      navegador: autor.navegador?.slice(0, 300),
      ...extra,
    },
  });
}
