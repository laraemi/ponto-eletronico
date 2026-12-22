import type { Metadata } from "next";
import Link from "next/link";
import { obterDb } from "@/lib/db";
import { PERFIS } from "@/lib/permissoes";
import { exigirAcesso } from "@/lib/sessao";
export const metadata: Metadata = { title: "Usuários" };
const POR_PAGINA = 25;

export default async function Pagina({ searchParams }: { searchParams: Promise<{ busca?: string | string[]; pagina?: string }> }) {
  const { usuario, permissoes } = await exigirAcesso("usuarios.ver");
  const q = await searchParams;
  const busca = (typeof q.busca === "string" ? q.busca : "").trim().slice(0, 100);
  const pagina = Math.min(10_000, Math.max(1, Number.parseInt(q.pagina ?? "1", 10) || 1));
  const where = {
    organizacaoId: usuario.organizacaoId,
    ...(busca && { OR: [{ nome: { contains: busca, mode: "insensitive" as const } }, { email: { contains: busca, mode: "insensitive" as const } }] }),
  };
  const db = obterDb();
  const [total, lista] = await Promise.all([
    db.usuario.count({ where }),
    db.usuario.findMany({ where, orderBy: [{ nome: "asc" }, { id: "asc" }], skip: (pagina - 1) * POR_PAGINA, take: POR_PAGINA, select: { id: true, nome: true, email: true, perfil: true, ativo: true, totpAtivadoEm: true } }),
  ]);
  const gerencia = permissoes.has("usuarios.gerenciar");
  const link = (p: number) => `/usuarios?${new URLSearchParams({ busca, pagina: String(p) })}`;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4"><h1>Usuários</h1>{gerencia && <Link href="/usuarios/novo" className="botao botao-principal">Novo usuário</Link>}</div>
      <form className="mt-6 flex items-end gap-3" role="search"><div className="max-w-sm flex-1"><label htmlFor="busca" className="text-sm font-semibold">Buscar por nome ou e-mail</label><input id="busca" name="busca" type="search" defaultValue={busca} className="campo" /></div><button className="botao botao-secundario">Buscar</button></form>
      <div className="cartao mt-4 overflow-x-auto p-0! sm:p-0!">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="text-apagado"><tr className="border-b border-borda">{["Nome", "Perfil", "Duas etapas", "Situação"].map((t) => <th key={t} scope="col" className="px-5 py-3 font-semibold">{t}</th>)}</tr></thead>
          <tbody className="divide-y divide-borda">{lista.map((u) => (
            <tr key={u.id}><td className="px-5 py-3">{gerencia ? <Link href={`/usuarios/${u.id}`} className="link">{u.nome}</Link> : <strong>{u.nome}</strong>}<br /><span className="text-apagado">{u.email}</span></td>
              <td className="px-5 py-3">{PERFIS[u.perfil]}</td><td className="px-5 py-3">{u.totpAtivadoEm ? "Ativa" : "Não configurada"}</td>
              <td className={`px-5 py-3 font-semibold ${u.ativo ? "text-sucesso" : "text-perigo"}`}>{u.ativo ? "Ativo" : "Inativo"}</td></tr>
          ))}</tbody>
        </table>
        {!lista.length && <p className="p-8 text-center text-apagado">Nenhum usuário encontrado.</p>}
      </div>
      <div className="mt-4 flex items-center justify-between text-sm text-apagado"><span>{total} no total</span><span className="flex gap-4">{pagina > 1 && <Link className="link" href={link(pagina - 1)}>Anterior</Link>}{pagina * POR_PAGINA < total && <Link className="link" href={link(pagina + 1)}>Próxima</Link>}</span></div>
    </>
  );
}
