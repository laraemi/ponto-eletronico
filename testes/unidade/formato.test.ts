import { expect, it } from "vitest";
import { iniciais, linhasDeDetalhe } from "@/lib/formato";
it("deixa os detalhes da auditoria legíveis", () => {
  expect(linhasDeDetalhe({ nome: "Ana", mudancas: { ativo: { de: true, para: false }, perfil: { de: "RH", para: "GESTOR" } } })).toEqual(["nome: Ana", "ativo: sim → não", "perfil: RH → GESTOR"]);
  expect(linhasDeDetalhe(null)).toEqual([]);
});
it("calcula iniciais", () => { expect([iniciais("Ana Maria Souza"), iniciais("Ana"), iniciais("")]).toEqual(["AS", "A", ""]); });
