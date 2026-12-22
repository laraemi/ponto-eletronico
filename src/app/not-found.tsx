import Link from "next/link";
export default function NaoEncontrada() {
  return <main className="grid min-h-dvh place-items-center p-6 text-center"><div><h1>Página não encontrada</h1><p className="mt-2 text-apagado">O endereço pode ter mudado.</p><Link href="/inicio" className="link mt-4 inline-block">Voltar ao início</Link></div></main>;
}
