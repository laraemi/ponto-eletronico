import { afterAll, describe, expect, it } from "vitest";
import { criarDb } from "@/lib/db";
import { codigoAtual } from "@/lib/totp";
import * as auth from "@/servicos/autenticacao";
import { cenario, origem, SENHA } from "./apoio";

const db = criarDb();
afterAll(() => db.$disconnect());

async function logar(email: string, senha = SENHA) {
  const r = await auth.entrar(db, email, senha, origem);
  if (!r.ok) throw new Error(r.erro);
  return (await auth.buscarSessao(db, r.token))!;
}
async function comSegundoFator(email: string) {
  const s = await logar(email);
  const segredo = await auth.prepararSegundoFator(db, s.usuarioId);
  const pendente = (await db.sessao.findUniqueOrThrow({ where: { id: s.id }, include: { usuario: true } }));
  const r = await auth.ativarSegundoFator(db, pendente, codigoAtual(segredo), origem);
  if (!r.ok) throw new Error(r.erro);
  return { segredo, ...r };
}

describe("entrada", () => {
  it("funcionário entra; e-mail aceita maiúsculas e espaços", async () => {
    const u = await (await cenario(db)).criar("FUNCIONARIO");
    expect(auth.etapaDa(await logar(`  ${u.email.toUpperCase()} `))).toBe("completa");
  });
  it("mesma mensagem para senha errada e conta inexistente", async () => {
    const u = await (await cenario(db)).criar("FUNCIONARIO");
    const a = await auth.entrar(db, u.email, "errada", origem);
    const b = await auth.entrar(db, "ninguem@teste.local", "errada", origem);
    expect(a).toEqual(b);
  });
  it("bloqueia após 5 erros, mesmo com tentativas simultâneas", async () => {
    const u = await (await cenario(db)).criar("FUNCIONARIO");
    await Promise.all(Array.from({ length: 10 }, () => auth.entrar(db, u.email, "errada", origem)));
    expect((await auth.entrar(db, u.email, SENHA, origem)).ok).toBe(false);
    const incorretas = await db.registroAuditoria.count({ where: { usuarioId: u.id, detalhes: { path: ["motivo"], equals: "senha incorreta" } } });
    expect(incorretas).toBe(5);
    await db.usuario.update({ where: { id: u.id }, data: { bloqueadoAte: new Date(Date.now() - 1000) } });
    expect((await auth.entrar(db, u.email, SENHA, origem)).ok).toBe(true);
  });
  it("conta desativada perde a sessão na hora", async () => {
    const u = await (await cenario(db)).criar("FUNCIONARIO");
    const r = await auth.entrar(db, u.email, SENHA, origem);
    if (!r.ok) throw new Error();
    await db.usuario.update({ where: { id: u.id }, data: { ativo: false } });
    expect(await auth.buscarSessao(db, r.token)).toBeNull();
  });
  it("sessão vence por prazo e por inatividade", async () => {
    const u = await (await cenario(db)).criar("FUNCIONARIO");
    for (const data of [{ expiraEm: new Date(0) }, { ultimoUsoEm: new Date(Date.now() - auth.INATIVIDADE) }]) {
      const r = await auth.entrar(db, u.email, SENHA, origem);
      if (!r.ok) throw new Error();
      expect(await auth.buscarSessao(db, r.token)).not.toBeNull();
      await db.sessao.updateMany({ where: { usuarioId: u.id }, data });
      expect(await auth.buscarSessao(db, r.token)).toBeNull();
    }
  });
});

describe("duas etapas", () => {
  it("RH é obrigado a configurar, depois a verificar", async () => {
    const u = await (await cenario(db)).criar("RH");
    expect(auth.etapaDa(await logar(u.email))).toBe("configurar");
    await comSegundoFator(u.email);
    expect(auth.etapaDa(await logar(u.email))).toBe("verificar");
  });
  it("não guarda o segredo em texto aberto", async () => {
    const u = await (await cenario(db)).criar("RH");
    const { segredo } = await comSegundoFator(u.email);
    expect((await db.usuario.findUniqueOrThrow({ where: { id: u.id } })).totpSegredo).not.toContain(segredo);
  });
  it("recusa reutilizar um código, aceita o próximo", async () => {
    const u = await (await cenario(db)).criar("RH");
    const { segredo } = await comSegundoFator(u.email);
    const s = await logar(u.email);
    expect((await auth.verificarSegundoFator(db, s, codigoAtual(segredo), origem)).ok).toBe(false);
    const r = await auth.verificarSegundoFator(db, s, codigoAtual(segredo, Date.now() + 30_000), origem);
    if (!r.ok) throw new Error(r.erro);
    expect(auth.etapaDa((await auth.buscarSessao(db, r.token))!)).toBe("completa");
  });
  it("código de recuperação vale uma vez só", async () => {
    const u = await (await cenario(db)).criar("ADMIN");
    const { codigos } = await comSegundoFator(u.email);
    expect((await auth.verificarSegundoFator(db, await logar(u.email), codigos[0]!, origem)).ok).toBe(true);
    expect((await auth.verificarSegundoFator(db, await logar(u.email), codigos[0]!, origem)).ok).toBe(false);
  });
  it("acertar a senha não renova as tentativas de código", async () => {
    const u = await (await cenario(db)).criar("RH");
    await comSegundoFator(u.email);
    let bloqueou = false;
    for (let i = 0; i < 4 && !bloqueou; i++) {
      const r = await auth.entrar(db, u.email, SENHA, origem);
      if (!r.ok) { bloqueou = true; break; }
      await auth.verificarSegundoFator(db, (await auth.buscarSessao(db, r.token))!, "000000", origem);
    }
    expect(bloqueou).toBe(true);
  });
});

describe("senha", () => {
  it("trocar encerra as outras sessões", async () => {
    const u = await (await cenario(db)).criar("FUNCIONARIO");
    const outra = await auth.entrar(db, u.email, SENHA, origem);
    const r = await auth.trocarSenha(db, await logar(u.email), SENHA, "Girafa#Verde88", origem);
    if (!r.ok || !outra.ok) throw new Error();
    expect(await auth.buscarSessao(db, outra.token)).toBeNull();
    expect(await auth.buscarSessao(db, r.token)).not.toBeNull();
  });
  it("link de redefinição funciona uma vez, vence e não expõe o token", async () => {
    const u = await (await cenario(db)).criar("FUNCIONARIO");
    const p = (await auth.pedirRedefinicao(db, u.email, origem))!;
    expect((await db.tokenRedefinicao.findFirstOrThrow({ where: { usuarioId: u.id } })).tokenHash).not.toBe(p.token);
    expect((await auth.redefinirSenha(db, p.token, "Girafa#Verde88", origem)).ok).toBe(true);
    expect((await auth.redefinirSenha(db, p.token, "Girafa#Verde99", origem)).ok).toBe(false);
    const v = (await auth.pedirRedefinicao(db, u.email, origem))!;
    await db.tokenRedefinicao.updateMany({ where: { usuarioId: u.id }, data: { expiraEm: new Date(0) } });
    expect((await auth.redefinirSenha(db, v.token, "Girafa#Verde99", origem)).ok).toBe(false);
    await logar(u.email, "Girafa#Verde88");
  });
});
