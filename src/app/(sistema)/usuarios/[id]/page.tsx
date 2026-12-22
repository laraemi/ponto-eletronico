import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AcoesSensiveis, FormAlterarUsuario } from "@/componentes/usuarios";
import { obterDb } from "@/lib/db";
import { LISTA_PERFIS, PERFIS } from "@/lib/permissoes";
import { exigirAcesso } from "@/lib/sessao";
export const metadata: Metadata = { title: "Alterar usuário" };
export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { usuario } = await exigirAcesso("usuarios.gerenciar");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const u = await obterDb().usuario.findFirst({ where: { id, organizacaoId: usuario.organizacaoId } });
  if (!u) notFound();
  const protegido = u.perfil === "ADMIN" && usuario.perfil !== "ADMIN";
  const perfis = LISTA_PERFIS.filter((p) => p !== "ADMIN" || usuario.perfil === "ADMIN").map((p) => ({ valor: p, nome: PERFIS[p] }));
  return (
    <div className="max-w-xl"><Link href="/usuarios" className="link text-sm">Usuários</Link><h1 className="mt-1">{u.nome}</h1>
      {protegido ? <p className="cartao mt-6">Somente um administrador pode alterar esta conta.</p> : <>
        <section className="cartao mt-6"><FormAlterarUsuario id={u.id} perfis={perfis} inicial={{ nome: u.nome, email: u.email, perfil: u.perfil, ativo: u.ativo }} /></section>
        {u.id !== usuario.id && <section className="cartao mt-6"><h2 className="mb-4">Acesso</h2><AcoesSensiveis id={u.id} duasEtapas={!!u.totpAtivadoEm} /></section>}
      </>}
    </div>
  );
}
