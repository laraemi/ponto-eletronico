import type { Metadata } from "next";
import { FormTrocarSenha } from "@/componentes/formularios-acesso";
import { exigirEtapa } from "@/lib/sessao";
export const metadata: Metadata = { title: "Criar senha" };
export default async function Pagina() {
  await exigirEtapa("trocar-senha");
  return <><h1>Crie a sua senha</h1><p className="mb-6 mt-1 text-apagado">A senha que você recebeu é temporária.</p><div className="cartao"><FormTrocarSenha /></div></>;
}
