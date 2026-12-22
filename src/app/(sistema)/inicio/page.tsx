import type { Metadata } from "next";
import Link from "next/link";
import { Relogio } from "@/componentes/relogio";
import { obterDb } from "@/lib/db";
import { exigirAcesso } from "@/lib/sessao";
export const metadata: Metadata = { title: "Início" };

export default async function Pagina() {
  const { usuario, permissoes } = await exigirAcesso();
  const db = obterDb();
  const { organizacaoId } = usuario;
  const org = await db.organizacao.findUniqueOrThrow({ where: { id: organizacaoId } });
  const numeros = permissoes.has("usuarios.ver")
    ? await Promise.all([
        db.usuario.count({ where: { organizacaoId, ativo: true } }),
        db.usuario.count({ where: { organizacaoId, ativo: true, totpAtivadoEm: { not: null } } }),
        db.estabelecimento.count({ where: { empresa: { organizacaoId }, ativo: true } }),
      ])
    : null;
  return (
    <>
      <h1>Olá, {usuario.nome.split(" ")[0]}</h1>
      <p className="mt-1 text-apagado">{org.nome}</p>
      <section className="cartao mt-6 py-12 text-center sm:py-16">
        <Relogio inicial={Date.now()} fuso={org.fusoHorario} />
        <p className="mx-auto mt-6 max-w-sm text-sm text-apagado">Horário do servidor. O botão de bater ponto entra na fase 3 da construção.</p>
      </section>
      {numeros && (
        <section aria-label="Resumo" className="mt-6 grid gap-4 sm:grid-cols-3">
          {["Usuários ativos", "Com duas etapas", "Filiais ativas"].map((t, i) => (
            <div key={t} className="cartao"><p className="text-sm text-apagado">{t}</p><p className="mt-1 text-3xl font-bold tabular-nums">{numeros[i]}</p></div>
          ))}
        </section>
      )}
      {!usuario.totpAtivadoEm && <p className="cartao mt-6 text-sm">Sua conta ainda não usa a verificação em duas etapas. <Link href="/configurar-2fa" className="link">Ativar agora</Link></p>}
    </>
  );
}
