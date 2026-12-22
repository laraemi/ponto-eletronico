import pg from "pg";
import { afterAll, describe, expect, it } from "vitest";
import { auditar } from "@/lib/auditoria";
import { criarDb } from "@/lib/db";
import { permissoesDe } from "@/lib/permissoes";
import * as usuarios from "@/servicos/usuarios";
import { cenario, origem } from "./apoio";

const db = criarDb();
afterAll(() => db.$disconnect());
const dados = (u: { nome: string; email: string; perfil: "FUNCIONARIO" | "GESTOR" | "RH" | "ADMIN" }) => ({ nome: u.nome, email: u.email, perfil: u.perfil, ativo: true });

describe("usuários", () => {
  it("cria com senha temporária e registra na auditoria sem a senha", async () => {
    const c = await cenario(db);
    const rh = await c.criar("RH");
    const r = await usuarios.criarUsuario(db, c.operador(rh), { nome: "Nova", email: `Nova-${rh.id}@Teste.local`, perfil: "GESTOR" });
    if (!r.ok) throw new Error(r.erro);
    const novo = await db.usuario.findUniqueOrThrow({ where: { email: `nova-${rh.id}@teste.local` } });
    expect(novo.trocarSenha).toBe(true);
    const log = await db.registroAuditoria.findFirstOrThrow({ where: { organizacaoId: c.org.id, acao: "usuario.criado" } });
    expect(JSON.stringify(log.detalhes)).not.toContain(r.senha);
  });
  it("RH não cria, promove nem altera administrador", async () => {
    const c = await cenario(db);
    const [rh, admin, func] = [await c.criar("RH"), await c.criar("ADMIN"), await c.criar("FUNCIONARIO")];
    const op = c.operador(rh);
    const r = [
      await usuarios.criarUsuario(db, op, { nome: "X", email: "x@x.com", perfil: "ADMIN" }),
      await usuarios.alterarUsuario(db, op, func.id, { ...dados(func), perfil: "ADMIN" }),
      await usuarios.alterarUsuario(db, op, admin.id, { ...dados(admin), ativo: false }),
      await usuarios.gerarNovaSenha(db, op, admin.id),
      await usuarios.removerSegundoFator(db, op, admin.id),
    ];
    expect(r.map((x) => x.ok)).toEqual([false, false, false, false, false]);
  });
  it("uma organização não alcança usuários de outra", async () => {
    const [a, b] = [await cenario(db), await cenario(db)];
    const op = a.operador(await a.criar("ADMIN"));
    const alvo = await b.criar("FUNCIONARIO");
    expect((await usuarios.alterarUsuario(db, op, alvo.id, { ...dados(alvo), nome: "Invadido" })).ok).toBe(false);
    expect((await usuarios.gerarNovaSenha(db, op, alvo.id)).ok).toBe(false);
    expect((await db.usuario.findUniqueOrThrow({ where: { id: alvo.id } })).nome).toBe(alvo.nome);
  });
  it("dois administradores não conseguem se desativar ao mesmo tempo", async () => {
    const c = await cenario(db);
    const [x, y] = [await c.criar("ADMIN"), await c.criar("ADMIN")];
    const r = await Promise.all([
      usuarios.alterarUsuario(db, c.operador(x), y.id, { ...dados(y), ativo: false }),
      usuarios.alterarUsuario(db, c.operador(y), x.id, { ...dados(x), ativo: false }),
    ]);
    expect(r.filter((i) => i.ok)).toHaveLength(1);
    expect(await db.usuario.count({ where: { organizacaoId: c.org.id, perfil: "ADMIN", ativo: true } })).toBe(1);
  });
  it("permissão ajustada vale só na própria organização e volta ao padrão", async () => {
    const [a, b] = [await cenario(db), await cenario(db)];
    const op = a.operador(await a.criar("ADMIN"));
    await usuarios.definirPermissao(db, op, "RH", "auditoria.ver", true);
    expect((await permissoesDe(db, a.org.id, "RH")).has("auditoria.ver")).toBe(true);
    expect((await permissoesDe(db, b.org.id, "RH")).has("auditoria.ver")).toBe(false);
    await usuarios.definirPermissao(db, op, "RH", "auditoria.ver", false);
    expect(await db.permissaoPerfil.count({ where: { organizacaoId: a.org.id } })).toBe(0);
    expect((await usuarios.definirPermissao(db, op, "ADMIN", "permissoes.gerenciar", false)).ok).toBe(false);
  });
});

describe("auditoria imutável", () => {
  it.each(["DATABASE_URL", "DATABASE_URL_DONO"])("recusa alterar, apagar e esvaziar usando %s", async (v) => {
    const { org } = await cenario(db);
    await auditar(db, { ...origem, organizacaoId: org.id }, "login.falha");
    const c = new pg.Client({ connectionString: process.env[v] });
    await c.connect();
    try {
      for (const sql of [`UPDATE "RegistroAuditoria" SET "acao" = 'x'`, `DELETE FROM "RegistroAuditoria"`, `TRUNCATE "RegistroAuditoria"`]) {
        await expect(c.query(sql)).rejects.toThrow(v === "DATABASE_URL" ? /permission denied/ : /somente inserção/);
      }
    } finally {
      await c.end();
    }
    expect(await db.registroAuditoria.count({ where: { organizacaoId: org.id } })).toBe(1);
  });
  it("a aplicação não consegue apagar usuários", async () => {
    const u = await (await cenario(db)).criar("FUNCIONARIO");
    await expect(db.usuario.delete({ where: { id: u.id } })).rejects.toThrow(/denied/);
  });
});
