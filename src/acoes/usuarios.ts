"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obterDb } from "@/lib/db";
import { LISTA_PERFIS } from "@/lib/permissoes";
import { exigirAcesso } from "@/lib/sessao";
import * as servico from "@/servicos/usuarios";

export type EstadoUsuario = { erro?: string; ok?: string; senha?: string; valores?: Record<string, string> };

const esquema = z.object({
  nome: z.string().trim().min(3, "Informe o nome completo.").max(120, "Nome muito longo."),
  email: z.string().trim().pipe(z.email("Informe um e-mail válido.")),
  perfil: z.enum(LISTA_PERFIS as [string, ...string[]]).transform((p) => p as (typeof LISTA_PERFIS)[number]),
});
const idValido = (id: string) => z.uuid().safeParse(id).success;
const textos = (f: FormData) => Object.fromEntries([...f].filter((e): e is [string, string] => typeof e[1] === "string"));

export async function criar(_: EstadoUsuario, f: FormData): Promise<EstadoUsuario> {
  const { operador } = await exigirAcesso("usuarios.gerenciar");
  const valores = textos(f);
  const d = esquema.safeParse(valores);
  if (!d.success) return { erro: d.error.issues[0]!.message, valores };
  const r = await servico.criarUsuario(obterDb(), operador, d.data);
  return r.ok ? { ok: `${d.data.nome} já pode entrar.`, senha: r.senha } : { erro: r.erro, valores };
}

export async function alterar(id: string, _: EstadoUsuario, f: FormData): Promise<EstadoUsuario> {
  const { operador } = await exigirAcesso("usuarios.gerenciar");
  const valores = textos(f);
  const d = esquema.safeParse(valores);
  if (!idValido(id)) return { erro: "Usuário não encontrado." };
  if (!d.success) return { erro: d.error.issues[0]!.message, valores };
  const r = await servico.alterarUsuario(obterDb(), operador, id, { ...d.data, ativo: f.get("ativo") === "on" });
  if (!r.ok) return { erro: r.erro, valores };
  revalidatePath("/usuarios", "layout");
  return { ok: "Alterações salvas." };
}

export async function novaSenha(id: string): Promise<EstadoUsuario> {
  const { operador } = await exigirAcesso("usuarios.gerenciar");
  if (!idValido(id)) return { erro: "Usuário não encontrado." };
  const r = await servico.gerarNovaSenha(obterDb(), operador, id);
  return r.ok ? { ok: "Senha temporária criada.", senha: r.senha } : { erro: r.erro };
}

export async function removerDuasEtapas(id: string): Promise<EstadoUsuario> {
  const { operador } = await exigirAcesso("usuarios.gerenciar");
  if (!idValido(id)) return { erro: "Usuário não encontrado." };
  const r = await servico.removerSegundoFator(obterDb(), operador, id);
  if (!r.ok) return { erro: r.erro };
  revalidatePath("/usuarios", "layout");
  return { ok: "Verificação em duas etapas removida." };
}

export async function definirPermissao(perfil: string, permissao: string, concedida: boolean): Promise<EstadoUsuario> {
  const { operador } = await exigirAcesso("permissoes.gerenciar");
  const p = LISTA_PERFIS.find((x) => x === perfil);
  if (!p) return { erro: "Perfil desconhecido." };
  const r = await servico.definirPermissao(obterDb(), operador, p, permissao, concedida === true);
  revalidatePath("/", "layout");
  return r.ok ? {} : { erro: r.erro };
}
