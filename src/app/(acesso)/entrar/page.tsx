import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FormEntrar } from "@/componentes/formularios-acesso";
import { CAMINHO, obterSessao } from "@/lib/sessao";
import { etapaDa } from "@/servicos/autenticacao";
export const metadata: Metadata = { title: "Entrar" };
export default async function Pagina({ searchParams }: { searchParams: Promise<{ senha?: string }> }) {
  const s = await obterSessao();
  if (s) redirect(CAMINHO[etapaDa(s)]);
  const { senha } = await searchParams;
  return <><h1>Entre na sua conta</h1><p className="mb-6 mt-1 text-apagado">Use o e-mail cadastrado pela sua empresa.</p><div className="cartao"><FormEntrar aviso={senha === "redefinida" ? "Senha redefinida. Entre com a nova senha." : undefined} /></div></>;
}
