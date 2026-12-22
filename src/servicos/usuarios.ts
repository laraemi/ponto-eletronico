import type { Perfil } from "@/generated/prisma/enums";
import { auditar, type Autor } from "@/lib/auditoria";
import { gerarSenhaTemporaria } from "@/lib/criptografia";
import type { Db, Tx } from "@/lib/db";
import { LISTA_PERMISSOES, PERMISSOES, permissaoFixa, type Permissao } from "@/lib/permissoes";
import { gerarHashSenha } from "@/lib/senha";
import { normalizarEmail, type Resultado } from "./autenticacao";

export type Operador = Autor & { perfil: Perfil };
type Dados = { nome: string; email: string; perfil: Perfil };

const falha = (erro: string) => ({ ok: false as const, erro });
const SO_ADMIN = "Somente um administrador pode criar ou alterar administradores.";
const emailRepetido = (e: unknown) => (e as { code?: string }).code === "P2002";

/** Busca sempre dentro da organização de quem opera e protege as contas de administrador. */
async function localizar(tx: Tx, op: Operador, id: string) {
  // Trava as contas de administrador para que duas alterações simultâneas não removam o último.
  await tx.$queryRaw`SELECT "id" FROM "Usuario" WHERE "organizacaoId" = ${op.organizacaoId}::uuid AND ("perfil" = 'ADMIN' OR "id" = ${id}::uuid) ORDER BY "id" FOR UPDATE`;
  const u = await tx.usuario.findFirst({ where: { id, organizacaoId: op.organizacaoId } });
  if (!u) return falha("Usuário não encontrado.");
  if (u.perfil === "ADMIN" && op.perfil !== "ADMIN") return falha(SO_ADMIN);
  return { ok: true as const, u };
}

export async function criarUsuario(db: Db, op: Operador, dados: Dados): Promise<Resultado<{ senha: string }>> {
  if (dados.perfil === "ADMIN" && op.perfil !== "ADMIN") return falha(SO_ADMIN);
  const senha = gerarSenhaTemporaria();
  const senhaHash = await gerarHashSenha(senha);
  try {
    await db.$transaction(async (tx) => {
      const u = await tx.usuario.create({
        data: { nome: dados.nome.trim(), email: normalizarEmail(dados.email), perfil: dados.perfil, organizacaoId: op.organizacaoId, senhaHash, trocarSenha: true },
      });
      await auditar(tx, op, "usuario.criado", { entidade: "Usuario", entidadeId: u.id, detalhes: { nome: u.nome, perfil: u.perfil } });
    });
  } catch (e) {
    if (emailRepetido(e)) return falha("Este e-mail não está disponível.");
    throw e;
  }
  return { ok: true, senha };
}

export async function alterarUsuario(db: Db, op: Operador, id: string, dados: Dados & { ativo: boolean }): Promise<Resultado> {
  if (dados.perfil === "ADMIN" && op.perfil !== "ADMIN") return falha(SO_ADMIN);
  try {
    return await db.$transaction(async (tx) => {
      const r = await localizar(tx, op, id);
      if (!r.ok) return r;
      const { u } = r;
      if (id === op.usuarioId && (!dados.ativo || dados.perfil !== u.perfil)) return falha("Você não pode desativar a própria conta nem mudar o próprio perfil.");
      if (u.perfil === "ADMIN" && u.ativo && (dados.perfil !== "ADMIN" || !dados.ativo)) {
        const outros = await tx.usuario.count({ where: { organizacaoId: op.organizacaoId, perfil: "ADMIN", ativo: true, id: { not: id } } });
        if (!outros) return falha("É preciso manter ao menos um administrador ativo.");
      }
      const novo = { nome: dados.nome.trim(), email: normalizarEmail(dados.email), perfil: dados.perfil, ativo: dados.ativo };
      const campos = (Object.keys(novo) as (keyof typeof novo)[]).filter((k) => novo[k] !== u[k]);
      if (!campos.length) return { ok: true as const };
      await tx.usuario.update({ where: { id }, data: novo });
      if (campos.some((c) => c !== "nome")) {
        if (id !== op.usuarioId) await tx.sessao.deleteMany({ where: { usuarioId: id } });
        await tx.tokenRedefinicao.deleteMany({ where: { usuarioId: id } });
      }
      await auditar(tx, op, "usuario.alterado", {
        entidade: "Usuario", entidadeId: id,
        detalhes: { nome: u.nome, mudancas: Object.fromEntries(campos.map((c) => [c, { de: u[c], para: novo[c] }])) },
      });
      return { ok: true as const };
    });
  } catch (e) {
    if (emailRepetido(e)) return falha("Este e-mail não está disponível.");
    throw e;
  }
}

export async function gerarNovaSenha(db: Db, op: Operador, id: string): Promise<Resultado<{ senha: string }>> {
  if (id === op.usuarioId) return falha("Troque a própria senha na página Segurança.");
  const senha = gerarSenhaTemporaria();
  const senhaHash = await gerarHashSenha(senha);
  return db.$transaction(async (tx) => {
    const r = await localizar(tx, op, id);
    if (!r.ok) return r;
    await tx.usuario.update({ where: { id }, data: { senhaHash, trocarSenha: true, tentativas: 0, bloqueadoAte: null } });
    await tx.sessao.deleteMany({ where: { usuarioId: id } });
    await tx.tokenRedefinicao.deleteMany({ where: { usuarioId: id } });
    await auditar(tx, op, "usuario.senha_temporaria", { entidade: "Usuario", entidadeId: id, detalhes: { nome: r.u.nome } });
    return { ok: true as const, senha };
  });
}

/** Para quem perdeu o celular e os códigos de recuperação. */
export async function removerSegundoFator(db: Db, op: Operador, id: string): Promise<Resultado> {
  if (id === op.usuarioId) return falha("Peça a outro administrador para remover as suas duas etapas.");
  return db.$transaction(async (tx) => {
    const r = await localizar(tx, op, id);
    if (!r.ok) return r;
    await tx.usuario.update({ where: { id }, data: { totpSegredo: null, totpAtivadoEm: null, totpUltimoPasso: 0 } });
    await tx.codigoRecuperacao.deleteMany({ where: { usuarioId: id } });
    await tx.sessao.deleteMany({ where: { usuarioId: id } });
    await auditar(tx, op, "usuario.segundo_fator_removido", { entidade: "Usuario", entidadeId: id, detalhes: { nome: r.u.nome } });
    return { ok: true as const };
  });
}

export async function definirPermissao(db: Db, op: Operador, perfil: Perfil, permissao: string, concedida: boolean): Promise<Resultado> {
  if (!LISTA_PERMISSOES.includes(permissao as Permissao)) return falha("Permissão desconhecida.");
  const p = permissao as Permissao;
  if (permissaoFixa(perfil, p)) return falha("O administrador sempre mantém esta permissão.");
  const chave = { organizacaoId: op.organizacaoId, perfil, permissao };
  await db.$transaction(async (tx) => {
    if ((PERMISSOES[p].padrao as readonly Perfil[]).includes(perfil) === concedida) {
      await tx.permissaoPerfil.deleteMany({ where: chave });
    } else {
      await tx.permissaoPerfil.upsert({ where: { organizacaoId_perfil_permissao: chave }, create: { ...chave, concedida }, update: { concedida } });
    }
    await auditar(tx, op, "permissao.alterada", { entidade: "PermissaoPerfil", detalhes: { perfil, permissao, concedida } });
  });
  return { ok: true };
}
