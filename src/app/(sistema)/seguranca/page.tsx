import type { Metadata } from "next";
import Link from "next/link";
import { encerrarOutras } from "@/acoes/acesso";
import { Enviar } from "@/componentes/basicos";
import { FormTrocarSenha } from "@/componentes/formularios-acesso";
import { obterDb } from "@/lib/db";
import { dataHora } from "@/lib/formato";
import { exigirAcesso } from "@/lib/sessao";
import { INATIVIDADE } from "@/servicos/autenticacao";
export const metadata: Metadata = { title: "Segurança" };

export default async function Pagina() {
  const { usuario, sessao } = await exigirAcesso();
  const db = obterDb();
  const agora = new Date();
  const [org, sessoes, codigos] = await Promise.all([
    db.organizacao.findUniqueOrThrow({ where: { id: usuario.organizacaoId } }),
    db.sessao.findMany({ where: { usuarioId: usuario.id, expiraEm: { gt: agora }, ultimoUsoEm: { gt: new Date(agora.getTime() - INATIVIDADE) } }, orderBy: { ultimoUsoEm: "desc" }, take: 20 }),
    db.codigoRecuperacao.count({ where: { usuarioId: usuario.id, usadoEm: null } }),
  ]);
  return (
    <>
      <h1>Segurança</h1>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <section className="cartao"><h2 className="mb-4">Alterar senha</h2><FormTrocarSenha /></section>
        <div className="space-y-6">
          <section className="cartao"><h2>Verificação em duas etapas</h2>
            {usuario.totpAtivadoEm
              ? <p className="mt-2 text-sm">Ativa desde {dataHora(usuario.totpAtivadoEm, org.fusoHorario)}. Restam {codigos} códigos de recuperação.</p>
              : <><p className="mt-2 text-sm text-apagado">Protege a conta mesmo que alguém descubra a sua senha.</p><Link href="/configurar-2fa" className="botao botao-principal mt-4">Ativar</Link></>}
          </section>
          <section className="cartao"><h2>Sessões abertas</h2>
            <ul className="mt-3 divide-y divide-borda text-sm">{sessoes.map((s) => (
              <li key={s.id} className="py-3"><p className="font-semibold">{s.id === sessao.id ? "Esta sessão" : "Outra sessão"}</p><p className="break-words text-apagado">{s.ip ?? "IP desconhecido"} · desde {dataHora(s.criadoEm, org.fusoHorario)}</p><p className="truncate text-xs text-apagado" title={s.navegador ?? ""}>{s.navegador}</p></li>
            ))}</ul>
            {sessoes.length > 1 && <form action={encerrarOutras} className="mt-3"><Enviar className="botao-secundario">Encerrar as outras</Enviar></form>}
          </section>
        </div>
      </div>
    </>
  );
}
