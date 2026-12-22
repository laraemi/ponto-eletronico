"use client";
import { Clock, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useFormStatus } from "react-dom";

export const Logo = () => (
  <span className="flex items-center gap-2.5 font-bold">
    <span className="grid size-9 place-items-center rounded-xl bg-marca text-sobre-marca"><Clock className="size-5" aria-hidden /></span>
    Ponto Eletrônico
  </span>
);

export function BotaoTema() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <button type="button" aria-label="Alternar entre modo claro e escuro" className="grid size-11 place-items-center rounded-lg hover:bg-suave"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
      <Sun className="hidden size-5 dark:block" aria-hidden /><Moon className="size-5 dark:hidden" aria-hidden />
    </button>
  );
}

export function Enviar({ children, className = "botao-principal" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className={`botao ${className}`}>{pending ? "Aguarde…" : children}</button>;
}

export function Aviso({ erro, ok }: { erro?: string; ok?: string }) {
  return (
    <div aria-live="polite">
      {(erro || ok) && <p className={`rounded-lg px-3 py-2.5 text-sm font-medium ${erro ? "bg-perigo-fundo text-perigo" : "bg-sucesso-fundo text-sucesso"}`}>{erro ?? ok}</p>}
    </div>
  );
}

export function Campo({ rotulo, dica, ...p }: { rotulo: string; dica?: string } & React.ComponentProps<"input">) {
  const id = p.id ?? p.name!;
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">{rotulo}</label>
      <input {...p} id={id} className="campo" aria-describedby={dica ? `${id}-dica` : undefined} />
      {dica && <p id={`${id}-dica`} className="mt-1.5 text-xs text-apagado">{dica}</p>}
    </div>
  );
}
