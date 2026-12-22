"use client";
import { useEffect, useState } from "react";

/** Mostra a hora do servidor. Mudar o relógio do computador não altera o que aparece aqui. */
export function Relogio({ inicial, fuso }: { inicial: number; fuso: string }) {
  const [agora, setAgora] = useState(inicial);
  useEffect(() => {
    let base = inicial;
    let marco = performance.now();
    const sincronizar = async () => {
      try {
        const antes = performance.now();
        const r = (await (await fetch("/api/hora", { cache: "no-store" })).json()) as { agora: number };
        marco = performance.now();
        base = r.agora + (marco - antes) / 2;
      } catch { /* sem rede: segue contando a partir da última sincronização */ }
    };
    void sincronizar();
    const visivel = () => { if (document.visibilityState === "visible") void sincronizar(); };
    const t = setInterval(() => setAgora(base + performance.now() - marco), 250);
    const s = setInterval(sincronizar, 60_000);
    document.addEventListener("visibilitychange", visivel);
    return () => { clearInterval(t); clearInterval(s); document.removeEventListener("visibilitychange", visivel); };
  }, [inicial]);
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("pt-BR", { ...o, timeZone: fuso }).format(agora);
  return (
    <div>
      <p className="text-6xl font-bold tabular-nums tracking-tight sm:text-7xl" data-testid="relogio">{f({ hour: "2-digit", minute: "2-digit", second: "2-digit" })}</p>
      <p className="mt-2 text-apagado first-letter:uppercase">{f({ weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
    </div>
  );
}
