import type { Metadata } from "next";
import { ChavePermissao } from "@/componentes/usuarios";
import { obterDb } from "@/lib/db";
import { calcularPermissoes, LISTA_PERFIS, LISTA_PERMISSOES, PERFIS, PERMISSOES, permissaoFixa } from "@/lib/permissoes";
import { exigirAcesso } from "@/lib/sessao";
export const metadata: Metadata = { title: "Permissões" };
export default async function Pagina() {
  const { usuario } = await exigirAcesso("permissoes.gerenciar");
  const ajustes = await obterDb().permissaoPerfil.findMany({ where: { organizacaoId: usuario.organizacaoId } });
  const porPerfil = LISTA_PERFIS.map((p) => ({ p, tem: calcularPermissoes(p, ajustes.filter((a) => a.perfil === p)) }));
  return (
    <>
      <h1>Permissões</h1><p className="mt-1 text-apagado">Cada mudança vale na hora e fica registrada na auditoria.</p>
      <div className="cartao mt-6 overflow-x-auto p-0! sm:p-0!">
        <table className="w-full min-w-[40rem] text-sm">
          <thead className="text-apagado"><tr className="border-b border-borda"><th scope="col" className="px-5 py-3 text-left font-semibold">Permissão</th>{LISTA_PERFIS.map((p) => <th key={p} scope="col" className="px-3 py-3 font-semibold">{PERFIS[p]}</th>)}</tr></thead>
          <tbody className="divide-y divide-borda">{LISTA_PERMISSOES.map((perm) => (
            <tr key={perm}><th scope="row" className="px-5 text-left font-semibold">{PERMISSOES[perm].nome}</th>
              {porPerfil.map(({ p, tem }) => <td key={p} className="px-3 text-center"><ChavePermissao perfil={p} permissao={perm} concedida={tem.has(perm)} fixa={permissaoFixa(p, perm)} rotulo={`${PERMISSOES[perm].nome}: ${PERFIS[p]}`} /></td>)}</tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}
