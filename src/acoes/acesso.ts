"use server";
import { redirect } from "next/navigation";
import { obterDb } from "@/lib/db";
import { enviarEmail } from "@/lib/email";
import { apagarCookie, CAMINHO, exigirAcesso, exigirEtapa, gravarCookie, lerOrigem, obterSessao } from "@/lib/sessao";
import * as auth from "@/servicos/autenticacao";

export type Estado = { erro?: string; ok?: string; email?: string; codigos?: string[] };
const campo = (f: FormData, n: string) => { const v = f.get(n); return typeof v === "string" ? v.slice(0, 300) : ""; };

async function seguir(token: string): Promise<never> {
  await gravarCookie(token);
  const s = await auth.buscarSessao(obterDb(), token);
  redirect(s ? CAMINHO[auth.etapaDa(s)] : "/entrar");
}

export async function entrar(_: Estado, f: FormData): Promise<Estado> {
  const email = campo(f, "email");
  const r = await auth.entrar(obterDb(), email, campo(f, "senha"), await lerOrigem());
  return r.ok ? seguir(r.token) : { erro: r.erro, email };
}

export async function verificar(_: Estado, f: FormData): Promise<Estado> {
  const r = await auth.verificarSegundoFator(obterDb(), await exigirEtapa("verificar"), campo(f, "codigo"), await lerOrigem());
  return r.ok ? seguir(r.token) : { erro: r.erro };
}

export async function ativarSegundoFator(_: Estado, f: FormData): Promise<Estado> {
  const s = await obterSessao();
  if (!s) redirect("/entrar");
  const r = await auth.ativarSegundoFator(obterDb(), s, campo(f, "codigo"), await lerOrigem());
  if (!r.ok) return { erro: r.erro };
  await gravarCookie(r.token);
  return { codigos: r.codigos };
}

export async function trocarSenha(_: Estado, f: FormData): Promise<Estado> {
  const s = await obterSessao();
  if (!s) redirect("/entrar");
  const etapa = auth.etapaDa(s);
  if (etapa !== "completa" && etapa !== "trocar-senha") redirect(CAMINHO[etapa]);
  if (campo(f, "nova") !== campo(f, "repetir")) return { erro: "As duas senhas novas não são iguais." };
  const r = await auth.trocarSenha(obterDb(), s, campo(f, "atual"), campo(f, "nova"), await lerOrigem());
  if (!r.ok) return { erro: r.erro };
  if (etapa === "trocar-senha") return seguir(r.token);
  await gravarCookie(r.token);
  return { ok: "Senha alterada. As outras sessões foram encerradas." };
}

export async function pedirRedefinicao(_: Estado, f: FormData): Promise<Estado> {
  const p = await auth.pedirRedefinicao(obterDb(), campo(f, "email"), await lerOrigem());
  if (p) {
    const link = `${process.env.APP_URL}/redefinir?token=${p.token}`;
    await enviarEmail(p.email, "Redefinição de senha", `Olá, ${p.nome}.\n\nPara criar uma nova senha, abra em até 30 minutos:\n${link}\n\nSe não foi você, ignore esta mensagem.`);
  }
  return { ok: "Se houver uma conta com este e-mail, enviaremos um link válido por 30 minutos." };
}

export async function redefinirSenha(_: Estado, f: FormData): Promise<Estado> {
  if (campo(f, "nova") !== campo(f, "repetir")) return { erro: "As duas senhas não são iguais." };
  const r = await auth.redefinirSenha(obterDb(), campo(f, "token"), campo(f, "nova"), await lerOrigem());
  if (!r.ok) return { erro: r.erro };
  redirect("/entrar?senha=redefinida");
}

export async function sair() {
  const s = await obterSessao();
  if (s) await auth.sair(obterDb(), s, await lerOrigem());
  await apagarCookie();
  redirect("/entrar");
}

export async function encerrarOutras(): Promise<void> {
  const { sessao } = await exigirAcesso();
  await auth.encerrarOutrasSessoes(obterDb(), sessao, await lerOrigem());
  redirect("/seguranca");
}
