import { randomBytes } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { cifrar, decifrar, gerarCodigoRecuperacao, gerarSenhaTemporaria, normalizarCodigo } from "@/lib/criptografia";
import { calcularPermissoes, exigeSegundoFator } from "@/lib/permissoes";
import { conferirSenha, gerarHashSenha, validarSenhaNova } from "@/lib/senha";
import { codigoAtual, gerarSegredoTotp, passoDoCodigo } from "@/lib/totp";

beforeAll(() => { process.env.CHAVE_CRIPTOGRAFIA = randomBytes(32).toString("base64"); });

describe("senha", () => {
  it("guarda Argon2id e confere corretamente", async () => {
    const h = await gerarHashSenha("Ponto@Demo2026");
    expect(h).toMatch(/^\$argon2id\$/);
    expect(await conferirSenha(h, "Ponto@Demo2026")).toBe(true);
    expect(await conferirSenha(h, "ponto@demo2026")).toBe(false);
  });
  it("nunca aprova conta inexistente, nem com a senha fictícia", async () => {
    expect(await conferirSenha(null, "senha-que-ninguem-usa")).toBe(false);
  });
  it.each([
    ["Curta1!", /10 caracteres/], ["somenteminusculas", /três tipos/], ["Maria.silva2026", /e-mail/], ["Cavalo#Azul77", null],
  ])("valida %s", (senha, esperado) => {
    const r = validarSenhaNova(senha, "maria.silva@x.com.br");
    if (esperado) expect(r).toMatch(esperado); else expect(r).toBeNull();
  });
  it("a senha temporária gerada cumpre a própria política", () => {
    expect(validarSenhaNova(gerarSenhaTemporaria(), "x@y.com")).toBeNull();
  });
});

describe("criptografia", () => {
  it("vai e volta, com resultado diferente a cada vez", () => {
    const [a, b] = [cifrar("segredo", "u1"), cifrar("segredo", "u1")];
    expect(a).not.toBe(b);
    expect(decifrar(a, "u1")).toBe("segredo");
  });
  it("recusa outro contexto e texto adulterado", () => {
    const c = cifrar("segredo", "u1");
    expect(() => decifrar(c, "u2")).toThrow();
    const b = Buffer.from(c.slice(3), "base64url");
    b[b.length - 1]! ^= 1;
    expect(() => decifrar(`v1.${b.toString("base64url")}`, "u1")).toThrow();
  });
  it("normaliza códigos de recuperação", () => {
    const c = gerarCodigoRecuperacao();
    expect(normalizarCodigo(` ${c.toLowerCase()} `)).toBe(c.replaceAll("-", ""));
  });
});

describe("código de duas etapas", () => {
  const segredo = gerarSegredoTotp();
  const agora = 1_800_000_000_000;
  it("aceita o código atual e o vizinho; recusa o antigo", () => {
    expect(passoDoCodigo(segredo, codigoAtual(segredo, agora), agora)).toBe(60_000_000);
    expect(passoDoCodigo(segredo, codigoAtual(segredo, agora - 30_000), agora)).toBe(59_999_999);
    expect(passoDoCodigo(segredo, codigoAtual(segredo, agora - 90_000), agora)).toBeNull();
    expect(passoDoCodigo(segredo, "abc", agora)).toBeNull();
  });
  it("segue o vetor oficial da RFC 6238", () => {
    expect(codigoAtual("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 59_000)).toBe("287082");
  });
});

describe("permissões", () => {
  it("aplica o padrão e os ajustes", () => {
    expect(calcularPermissoes("FUNCIONARIO", []).size).toBe(0);
    expect(calcularPermissoes("RH", []).has("auditoria.ver")).toBe(false);
    expect(calcularPermissoes("RH", [{ permissao: "auditoria.ver", concedida: true }]).has("auditoria.ver")).toBe(true);
    expect(calcularPermissoes("RH", [{ permissao: "usuarios.ver", concedida: false }]).has("usuarios.ver")).toBe(false);
  });
  it("não deixa o administrador se trancar do lado de fora", () => {
    expect(calcularPermissoes("ADMIN", [{ permissao: "permissoes.gerenciar", concedida: false }]).has("permissoes.gerenciar")).toBe(true);
  });
  it("exige duas etapas de RH e administrador", () => {
    expect((["FUNCIONARIO", "GESTOR", "RH", "ADMIN"] as const).filter(exigeSegundoFator)).toEqual(["RH", "ADMIN"]);
  });
});
