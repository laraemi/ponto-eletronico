import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { buscarSessao, DURACAO_SESSAO, etapaDa, type Etapa } from "@/servicos/autenticacao";
import type { Operador } from "@/servicos/usuarios";
import type { Origem } from "./auditoria";
import { obterDb } from "./db";
import { permissoesDe, type Permissao } from "./permissoes";

const COOKIE = "ponto_sessao";

export async function lerOrigem(): Promise<Origem> {
  const h = await headers();
  // Em produção, o proxy reverso deve sobrescrever este cabeçalho com o IP real.
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim().slice(0, 45) ?? null, navegador: h.get("user-agent") };
}

export async function gravarCookie(token: string) {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: DURACAO_SESSAO / 1000,
    secure: process.env.APP_URL?.startsWith("https://") ?? true,
  });
}
export const apagarCookie = async () => void (await cookies()).delete(COOKIE);

export const obterSessao = cache(async () => buscarSessao(obterDb(), (await cookies()).get(COOKIE)?.value));

export const CAMINHO: Record<Etapa, string> = {
  configurar: "/configurar-2fa", verificar: "/verificar", "trocar-senha": "/trocar-senha", completa: "/inicio",
};

/** Exige sessão exatamente na etapa indicada; se não, leva a pessoa para a etapa certa. */
export async function exigirEtapa(etapa: Etapa) {
  const s = await obterSessao();
  if (!s) redirect("/entrar");
  const atual = etapaDa(s);
  if (atual !== etapa) redirect(CAMINHO[atual]);
  return s;
}

/** Use em toda página e ação do sistema: a proteção fica junto dos dados, não só no menu. */
export const exigirAcesso = cache(async (permissao?: Permissao) => {
  const sessao = await exigirEtapa("completa");
  const { usuario } = sessao;
  const permissoes = await permissoesDe(obterDb(), usuario.organizacaoId, usuario.perfil);
  if (permissao && !permissoes.has(permissao)) redirect("/sem-acesso");
  const operador: Operador = {
    ...(await lerOrigem()), usuarioId: usuario.id, organizacaoId: usuario.organizacaoId, nome: usuario.nome, perfil: usuario.perfil,
  };
  return { sessao, usuario, permissoes, operador };
});
