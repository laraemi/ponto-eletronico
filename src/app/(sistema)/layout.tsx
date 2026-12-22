import { LogOut } from "lucide-react";
import { sair } from "@/acoes/acesso";
import { BotaoTema, Logo } from "@/componentes/basicos";
import { Navegacao, type ItemMenu } from "@/componentes/navegacao";
import { iniciais } from "@/lib/formato";
import { PERFIS, type Permissao } from "@/lib/permissoes";
import { exigirAcesso } from "@/lib/sessao";

const MENU: (ItemMenu & { permissao?: Permissao })[] = [
  { href: "/inicio", nome: "Início", icone: "inicio" },
  { href: "/usuarios", nome: "Usuários", icone: "usuarios", permissao: "usuarios.ver" },
  { href: "/permissoes", nome: "Permissões", icone: "permissoes", permissao: "permissoes.gerenciar" },
  { href: "/auditoria", nome: "Auditoria", icone: "auditoria", permissao: "auditoria.ver" },
  { href: "/seguranca", nome: "Segurança", icone: "seguranca" },
];

export default async function Layout({ children }: { children: React.ReactNode }) {
  const { usuario, permissoes } = await exigirAcesso();
  const itens = MENU.filter((m) => !m.permissao || permissoes.has(m.permissao)).map(({ href, nome, icone }) => ({ href, nome, icone }));
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_1fr]">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-10 focus:rounded-lg focus:bg-superficie focus:p-3">Pular para o conteúdo</a>
      <aside className="border-b border-borda bg-superficie lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between p-4 lg:py-6"><Logo /><div className="lg:hidden"><BotaoTema /></div></div>
        <Navegacao itens={itens} />
        <div className="flex items-center gap-3 border-t border-borda px-4 py-2 lg:mt-auto lg:py-4">
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-suave text-xs font-bold">{iniciais(usuario.nome)}</span>
          <span className="min-w-0 flex-1 text-sm"><span className="block truncate font-semibold">{usuario.nome}</span><span className="text-apagado">{PERFIS[usuario.perfil]}</span></span>
          <form action={sair}><button aria-label="Sair" title="Sair" className="grid size-11 place-items-center rounded-lg hover:bg-suave"><LogOut className="size-5" aria-hidden /></button></form>
        </div>
      </aside>
      <div className="min-w-0">
        <div className="hidden justify-end px-8 pt-4 lg:flex"><BotaoTema /></div>
        <main id="conteudo" className="mx-auto max-w-5xl px-4 py-6 sm:px-8 lg:pt-2">{children}</main>
      </div>
    </div>
  );
}
