import type { Metadata } from "next";
import Link from "next/link";
import { ACOES, type Acao } from "@/lib/auditoria";
import { obterDb } from "@/lib/db";
import { dataHora, linhasDeDetalhe } from "@/lib/formato";
import { exigirAcesso } from "@/lib/sessao";
export const metadata: Metadata = { title: "Auditoria" };
const POR_PAGINA = 50;

export default async function Pagina({ searchParams }: { searchParams: Promise<{ acao?: string; antes?: string }> }) {
  const { usuario } = await exigirAcesso("auditoria.ver");
  const q = await searchParams;
  const acao = typeof q.acao === "string" && Object.hasOwn(ACOES, q.acao) ? q.acao : "";
  const antes = typeof q.antes === "string" && /^\d{1,18}$/.test(q.antes) ? BigInt(q.antes) : null;
  const db = obterDb();
  const [org, lista] = await Promise.all([
    db.organizacao.findUniqueOrThrow({ where: { id: usuario.organizacaoId } }),
    db.registroAuditoria.findMany({ where: { organizacaoId: usuario.organizacaoId, ...(acao && { acao }), ...(antes && { id: { lt: antes } }) }, orderBy: { id: "desc" }, take: POR_PAGINA + 1 }),
  ]);
  const visiveis = lista.slice(0, POR_PAGINA);
  return (
    <>
      <h1>Auditoria</h1><p className="mt-1 text-apagado">Estes registros não podem ser alterados nem apagados.</p>
      <form className="mt-6 flex items-end gap-3"><div className="max-w-sm flex-1"><label htmlFor="acao" className="text-sm font-semibold">Ação</label><select id="acao" name="acao" defaultValue={acao} className="campo"><option value="">Todas</option>{Object.entries(ACOES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div><button className="botao botao-secundario">Filtrar</button></form>
      <div className="cartao mt-4 overflow-x-auto p-0! sm:p-0!">
        <table className="w-full min-w-[46rem] text-left text-sm">
          <thead className="text-apagado"><tr className="border-b border-borda">{["Data e hora", "Autor", "Ação", "Detalhes", "IP"].map((t) => <th key={t} scope="col" className="px-5 py-3 font-semibold">{t}</th>)}</tr></thead>
          <tbody className="divide-y divide-borda">{visiveis.map((r) => (
            <tr key={String(r.id)} className="align-top"><td className="whitespace-nowrap px-5 py-3 tabular-nums">{dataHora(r.criadoEm, org.fusoHorario)}</td><td className="px-5 py-3">{r.autorNome ?? "Desconhecido"}</td><td className="px-5 py-3 font-semibold">{ACOES[r.acao as Acao] ?? r.acao}</td><td className="max-w-xs break-words px-5 py-3 text-apagado">{linhasDeDetalhe(r.detalhes).map((l) => <span key={l} className="block">{l}</span>)}</td><td className="px-5 py-3">{r.ip}</td></tr>
          ))}</tbody>
        </table>
        {!visiveis.length && <p className="p-8 text-center text-apagado">Nenhum registro encontrado.</p>}
      </div>
      {lista.length > POR_PAGINA && <Link className="link mt-4 inline-block text-sm" href={`/auditoria?${new URLSearchParams({ acao, antes: String(visiveis.at(-1)!.id) })}`}>Registros mais antigos</Link>}
    </>
  );
}
