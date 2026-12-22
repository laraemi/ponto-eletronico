"use client";
export default function Erro({ reset }: { reset: () => void }) {
  return <main className="grid min-h-dvh place-items-center p-6 text-center"><div><h1>Algo deu errado</h1><p className="mt-2 text-apagado">Tente de novo. Se continuar, avise o suporte.</p><button onClick={reset} className="botao botao-principal mt-4">Tentar de novo</button></div></main>;
}
