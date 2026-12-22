import type { Perfil } from "@/generated/prisma/enums";
import type { Db, Tx } from "./db";

/** Cada fase acrescenta as suas permissões aqui. */
export const PERMISSOES = {
  "usuarios.ver": { nome: "Ver usuários", padrao: ["RH", "ADMIN"] },
  "usuarios.gerenciar": { nome: "Criar e alterar usuários", padrao: ["RH", "ADMIN"] },
  "permissoes.gerenciar": { nome: "Configurar permissões", padrao: ["ADMIN"] },
  "auditoria.ver": { nome: "Consultar a auditoria", padrao: ["ADMIN"] },
} as const satisfies Record<string, { nome: string; padrao: readonly Perfil[] }>;

export type Permissao = keyof typeof PERMISSOES;
export const LISTA_PERMISSOES = Object.keys(PERMISSOES) as Permissao[];

export const PERFIS: Record<Perfil, string> = {
  FUNCIONARIO: "Funcionário",
  GESTOR: "Gestor",
  RH: "RH",
  ADMIN: "Administrador",
};
export const LISTA_PERFIS = Object.keys(PERFIS) as Perfil[];

/** Perfis que enxergam dados de muitas pessoas não entram sem o segundo fator. */
export const exigeSegundoFator = (perfil: Perfil) => perfil === "ADMIN" || perfil === "RH";

/** O administrador nunca perde o acesso às permissões; senão ninguém conseguiria devolvê-lo. */
export const permissaoFixa = (perfil: Perfil, p: Permissao) => perfil === "ADMIN" && p === "permissoes.gerenciar";

export function calcularPermissoes(perfil: Perfil, ajustes: { permissao: string; concedida: boolean }[]): Set<Permissao> {
  const mapa = new Map(ajustes.map((a) => [a.permissao, a.concedida]));
  return new Set(
    LISTA_PERMISSOES.filter(
      (p) => permissaoFixa(perfil, p) || (mapa.get(p) ?? (PERMISSOES[p].padrao as readonly Perfil[]).includes(perfil)),
    ),
  );
}

export async function permissoesDe(db: Db | Tx, organizacaoId: string, perfil: Perfil) {
  return calcularPermissoes(perfil, await db.permissaoPerfil.findMany({ where: { organizacaoId, perfil } }));
}
