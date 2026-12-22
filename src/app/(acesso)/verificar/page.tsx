import type { Metadata } from "next";
import { sair } from "@/acoes/acesso";
import { FormVerificar } from "@/componentes/formularios-acesso";
import { exigirEtapa } from "@/lib/sessao";
export const metadata: Metadata = { title: "Verificação" };
export default async function Pagina() {
  await exigirEtapa("verificar");
  return <><h1>Confirme que é você</h1><p className="mb-6 mt-1 text-apagado">Digite o código do seu aplicativo autenticador.</p><div className="cartao"><FormVerificar /></div><form action={sair} className="mt-4 text-center"><button className="link text-sm">Entrar com outra conta</button></form></>;
}
