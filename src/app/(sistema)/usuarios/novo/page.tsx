import type { Metadata } from "next";
import Link from "next/link";
import { FormCriarUsuario } from "@/componentes/usuarios";
import { LISTA_PERFIS, PERFIS } from "@/lib/permissoes";
import { exigirAcesso } from "@/lib/sessao";
export const metadata: Metadata = { title: "Novo usuário" };
export default async function Pagina() {
  const { usuario } = await exigirAcesso("usuarios.gerenciar");
  const perfis = LISTA_PERFIS.filter((p) => p !== "ADMIN" || usuario.perfil === "ADMIN").map((p) => ({ valor: p, nome: PERFIS[p] }));
  return <div className="max-w-xl"><Link href="/usuarios" className="link text-sm">Usuários</Link><h1 className="mt-1">Novo usuário</h1><div className="cartao mt-6"><FormCriarUsuario perfis={perfis} /></div></div>;
}
