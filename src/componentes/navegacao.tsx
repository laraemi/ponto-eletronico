"use client";
import { History, House, KeyRound, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONES = { inicio: House, usuarios: Users, permissoes: KeyRound, auditoria: History, seguranca: ShieldCheck };
export type ItemMenu = { href: string; nome: string; icone: keyof typeof ICONES };

export function Navegacao({ itens }: { itens: ItemMenu[] }) {
  const atual = usePathname();
  return (
    <nav aria-label="Principal" className="flex gap-1 overflow-x-auto px-3 pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
      {itens.map(({ href, nome, icone }) => {
        const Icone = ICONES[icone];
        const ativo = atual === href || atual.startsWith(`${href}/`);
        return (
          <Link key={href} href={href} aria-current={ativo ? "page" : undefined}
            className={`flex min-h-11 shrink-0 items-center gap-3 rounded-lg px-3 text-sm font-semibold ${ativo ? "bg-marca text-sobre-marca" : "text-apagado hover:bg-suave hover:text-texto"}`}>
            <Icone className="size-5" aria-hidden />{nome}
          </Link>
        );
      })}
    </nav>
  );
}
