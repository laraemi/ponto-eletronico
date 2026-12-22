import type { Sessao, Usuario } from "@/generated/prisma/client";
import { auditar, type Autor, type Origem } from "@/lib/auditoria";
import { cifrar, decifrar, gerarCodigoRecuperacao, gerarToken, normalizarCodigo, sha256 } from "@/lib/criptografia";
import type { Db, Tx } from "@/lib/db";
import { exigeSegundoFator } from "@/lib/permissoes";
import { conferirSenha, gerarHashSenha, validarSenhaNova } from "@/lib/senha";
import { gerarSegredoTotp, passoDoCodigo } from "@/lib/totp";

const MINUTO = 60_000;
export const DURACAO_SESSAO = 12 * 60 * MINUTO;
export const INATIVIDADE = 60 * MINUTO;
export const MAX_TENTATIVAS = 5;
const VALIDADE_REDEFINICAO = 30 * MINUTO;

export type Resultado<T = object> = ({ ok: true } & T) | { ok: false; erro: string };
export type SessaoAtiva = Sessao & { usuario: Usuario };
export type Etapa = "configurar" | "verificar" | "trocar-senha" | "completa";

const falha = (erro: string) => ({ ok: false as const, erro });
const autorDe = (u: Usuario, o: Origem): Autor => ({ ...o, usuarioId: u.id, organizacaoId: u.organizacaoId, nome: u.nome });
const mascarar = (email: string) => email.replace(/^(.{2})[^@]*/, "$1***");
export const normalizarEmail = (e: string) => e.trim().toLowerCase();

/**
 * Reserva uma tentativa ANTES de conferir a credencial, em um único comando,
 * para que pedidos simultâneos não ultrapassem o limite. Falso = conta bloqueada.
 */
async function reservarTentativa(db: Db | Tx, usuarioId: string) {
  const linhas = await db.$queryRaw<{ id: string }[]>`
    UPDATE "Usuario" SET
      "tentativas" = CASE WHEN "bloqueadoAte" IS NULL THEN "tentativas" + 1 ELSE 1 END,
      "bloqueadoAte" = CASE WHEN "bloqueadoAte" IS NULL AND "tentativas" + 1 >= ${MAX_TENTATIVAS}
                            THEN now() + interval '15 minutes' END
    WHERE "id" = ${usuarioId}::uuid AND ("bloqueadoAte" IS NULL OR "bloqueadoAte" <= now())
    RETURNING "id"`;
  return linhas.length === 1;
}
const limparTentativas = (db: Db | Tx, id: string) =>
  db.usuario.update({ where: { id }, data: { tentativas: 0, bloqueadoAte: null } });

async function criarSessao(db: Db | Tx, usuarioId: string, origem: Origem, segundoFatorEm: Date | null) {
  const token = gerarToken();
  await db.sessao.create({
    data: {
      usuarioId, tokenHash: sha256(token), segundoFatorEm, ip: origem.ip,
      navegador: origem.navegador?.slice(0, 300), expiraEm: new Date(Date.now() + DURACAO_SESSAO),
    },
  });
  return token;
}

export function etapaDa(s: SessaoAtiva): Etapa {
  if (s.usuario.totpAtivadoEm && !s.segundoFatorEm) return "verificar";
  if (!s.usuario.totpAtivadoEm && exigeSegundoFator(s.usuario.perfil)) return "configurar";
  return s.usuario.trocarSenha ? "trocar-senha" : "completa";
}

const ERRO_LOGIN = "E-mail ou senha incorretos, ou conta bloqueada por 15 minutos após várias tentativas.";

export async function entrar(db: Db, emailBruto: string, senha: string, origem: Origem): Promise<Resultado<{ token: string }>> {
  const email = normalizarEmail(emailBruto);
  const usuario = await db.usuario.findUnique({ where: { email } });
  const liberado = usuario ? usuario.ativo && (await reservarTentativa(db, usuario.id)) : false;
  const senhaOk = await conferirSenha(usuario?.senhaHash ?? null, senha.slice(0, 128));
  if (!usuario || !liberado || !senhaOk) {
    await auditar(db, usuario ? autorDe(usuario, origem) : origem, "login.falha", {
      detalhes: { email: mascarar(email), motivo: !usuario ? "conta inexistente" : !usuario.ativo ? "conta inativa" : !liberado ? "conta bloqueada" : "senha incorreta" },
    });
    return falha(ERRO_LOGIN);
  }
  // Com segundo fator, o contador só zera depois do código; senão a senha serviria para tentar códigos sem fim.
  const token = await db.$transaction(async (tx) => {
    if (!usuario.totpAtivadoEm) {
      await limparTentativas(tx, usuario.id);
      await auditar(tx, autorDe(usuario, origem), "login.sucesso");
    }
    return criarSessao(tx, usuario.id, origem, null);
  });
  return { ok: true, token };
}

export async function buscarSessao(db: Db, token: string | undefined): Promise<SessaoAtiva | null> {
  if (!token) return null;
  const s = await db.sessao.findUnique({ where: { tokenHash: sha256(token) }, include: { usuario: true } });
  const agora = Date.now();
  if (!s || !s.usuario.ativo || s.expiraEm.getTime() <= agora || s.ultimoUsoEm.getTime() + INATIVIDADE <= agora) return null;
  if (agora - s.ultimoUsoEm.getTime() > MINUTO) {
    await db.sessao.updateMany({ where: { id: s.id }, data: { ultimoUsoEm: new Date(agora) } });
  }
  return s;
}

/** Aceita o código do aplicativo (uma única vez) ou um código de recuperação. */
export async function verificarSegundoFator(db: Db, s: SessaoAtiva, codigo: string, origem: Origem): Promise<Resultado<{ token: string }>> {
  const u = s.usuario;
  const autor = autorDe(u, origem);
  if (!u.totpAtivadoEm || !u.totpSegredo) return falha("A verificação em duas etapas não está ativa.");
  if (!(await reservarTentativa(db, u.id))) return falha("Muitas tentativas. Aguarde 15 minutos.");

  const segredo = decifrar(u.totpSegredo, u.id);
  return db.$transaction(async (tx) => {
    const limpo = normalizarCodigo(codigo);
    const passo = passoDoCodigo(segredo, limpo);
    let valido = false;
    if (passo !== null) {
      valido = (await tx.usuario.updateMany({ where: { id: u.id, totpUltimoPasso: { lt: passo } }, data: { totpUltimoPasso: passo } })).count === 1;
    } else if (limpo.length === 15) {
      valido = (await tx.codigoRecuperacao.updateMany({
        where: { usuarioId: u.id, codigoHash: sha256(limpo), usadoEm: null }, data: { usadoEm: new Date() },
      })).count === 1;
      if (valido) await auditar(tx, autor, "login.codigo_recuperacao");
    }
    if (!valido) {
      await auditar(tx, autor, "login.segundo_fator_falha");
      return falha("Código incorreto ou já usado. Aguarde o próximo código e tente de novo.");
    }
    await limparTentativas(tx, u.id);
    await tx.sessao.deleteMany({ where: { id: s.id } }); // novo token ao subir de nível
    await auditar(tx, autor, "login.sucesso");
    return { ok: true as const, token: await criarSessao(tx, u.id, origem, new Date()) };
  });
}

/** Segredo ainda não confirmado; é reaproveitado se a página for recarregada. */
export async function prepararSegundoFator(db: Db, usuarioId: string): Promise<string> {
  const atual = await db.usuario.findUniqueOrThrow({ where: { id: usuarioId } });
  if (atual.totpAtivadoEm) throw new Error("O segundo fator já está ativo.");
  if (!atual.totpSegredo) {
    await db.usuario.updateMany({
      where: { id: usuarioId, totpSegredo: null }, data: { totpSegredo: cifrar(gerarSegredoTotp(), usuarioId) },
    });
  }
  const u = await db.usuario.findUniqueOrThrow({ where: { id: usuarioId } });
  return decifrar(u.totpSegredo!, usuarioId);
}

export async function ativarSegundoFator(db: Db, s: SessaoAtiva, codigo: string, origem: Origem): Promise<Resultado<{ token: string; codigos: string[] }>> {
  const u = s.usuario;
  if (u.totpAtivadoEm || !u.totpSegredo) return falha("Recarregue a página e tente de novo.");
  const passo = passoDoCodigo(decifrar(u.totpSegredo, u.id), normalizarCodigo(codigo));
  if (passo === null) return falha("Código incorreto. Confira se o relógio do celular está no automático.");
  const codigos = Array.from({ length: 8 }, gerarCodigoRecuperacao);
  return db.$transaction(async (tx) => {
    const agora = new Date();
    const r = await tx.usuario.updateMany({
      where: { id: u.id, totpAtivadoEm: null, totpSegredo: u.totpSegredo }, data: { totpAtivadoEm: agora, totpUltimoPasso: passo },
    });
    if (r.count !== 1) return falha("Recarregue a página e tente de novo.");
    await tx.codigoRecuperacao.deleteMany({ where: { usuarioId: u.id } });
    await tx.codigoRecuperacao.createMany({ data: codigos.map((c) => ({ usuarioId: u.id, codigoHash: sha256(normalizarCodigo(c)) })) });
    await tx.sessao.deleteMany({ where: { usuarioId: u.id } });
    await auditar(tx, autorDe(u, origem), "segundo_fator.ativado");
    return { ok: true as const, codigos, token: await criarSessao(tx, u.id, origem, agora) };
  });
}

/** Troca a senha, encerra todas as sessões e abre uma nova para quem trocou. */
export async function trocarSenha(db: Db, s: SessaoAtiva, atual: string, nova: string, origem: Origem): Promise<Resultado<{ token: string }>> {
  const u = s.usuario;
  const erro = validarSenhaNova(nova, u.email);
  if (erro) return falha(erro);
  if (atual === nova) return falha("A nova senha precisa ser diferente da atual.");
  if (!(await reservarTentativa(db, u.id))) return falha("Muitas tentativas. Aguarde 15 minutos.");
  if (!(await conferirSenha(u.senhaHash, atual.slice(0, 128)))) return falha("A senha atual está incorreta.");
  const senhaHash = await gerarHashSenha(nova);
  const token = await db.$transaction(async (tx) => {
    await tx.usuario.update({ where: { id: u.id }, data: { senhaHash, trocarSenha: false, tentativas: 0, bloqueadoAte: null } });
    await tx.sessao.deleteMany({ where: { usuarioId: u.id } });
    await tx.tokenRedefinicao.deleteMany({ where: { usuarioId: u.id } });
    await auditar(tx, autorDe(u, origem), "senha.alterada");
    return criarSessao(tx, u.id, origem, s.segundoFatorEm);
  });
  return { ok: true, token };
}

export async function sair(db: Db, s: SessaoAtiva, origem: Origem) {
  await db.sessao.deleteMany({ where: { id: s.id } });
  await auditar(db, autorDe(s.usuario, origem), "sessao.encerrada");
}

export async function encerrarOutrasSessoes(db: Db, s: SessaoAtiva, origem: Origem) {
  const { count } = await db.sessao.deleteMany({ where: { usuarioId: s.usuarioId, id: { not: s.id } } });
  await auditar(db, autorDe(s.usuario, origem), "sessao.outras_encerradas", { detalhes: { quantidade: count } });
}

/** Devolve o token só para quem envia o e-mail; a tela nunca informa se a conta existe. */
export async function pedirRedefinicao(db: Db, emailBruto: string, origem: Origem) {
  const u = await db.usuario.findUnique({ where: { email: normalizarEmail(emailBruto) } });
  if (!u?.ativo) return null;
  const recentes = await db.tokenRedefinicao.count({ where: { usuarioId: u.id, criadoEm: { gt: new Date(Date.now() - 60 * MINUTO) } } });
  if (recentes >= 3) return null;
  const token = gerarToken();
  await db.tokenRedefinicao.create({ data: { usuarioId: u.id, tokenHash: sha256(token), expiraEm: new Date(Date.now() + VALIDADE_REDEFINICAO) } });
  await auditar(db, autorDe(u, origem), "senha.redefinicao_pedida");
  return { token, email: u.email, nome: u.nome };
}

export async function redefinirSenha(db: Db, token: string, nova: string, origem: Origem): Promise<Resultado> {
  const invalido = falha("Este link venceu ou já foi usado. Peça um novo.");
  const t = await db.tokenRedefinicao.findUnique({ where: { tokenHash: sha256(token) }, include: { usuario: true } });
  if (!t || !t.usuario.ativo) return invalido;
  const erro = validarSenhaNova(nova, t.usuario.email);
  if (erro) return falha(erro);
  const senhaHash = await gerarHashSenha(nova);
  return db.$transaction(async (tx) => {
    const agora = new Date();
    const r = await tx.tokenRedefinicao.updateMany({ where: { id: t.id, usadoEm: null, expiraEm: { gt: agora } }, data: { usadoEm: agora } });
    if (r.count !== 1) return invalido;
    // O segundo fator continua valendo: o link troca só a senha.
    await tx.usuario.update({ where: { id: t.usuarioId }, data: { senhaHash, trocarSenha: false } });
    await tx.sessao.deleteMany({ where: { usuarioId: t.usuarioId } });
    await auditar(tx, autorDe(t.usuario, origem), "senha.redefinida");
    return { ok: true as const };
  });
}
