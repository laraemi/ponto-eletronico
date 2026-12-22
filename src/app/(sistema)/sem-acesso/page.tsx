import Link from "next/link";
export default function Pagina() {
  return <div className="cartao"><h1>Você não tem acesso a esta página</h1><p className="mt-2 text-apagado">Se precisar dela, fale com o administrador do sistema.</p><Link href="/inicio" className="link mt-4 inline-block">Voltar ao início</Link></div>;
}
