import type { Metadata } from "next";
import { FormRecuperar } from "@/componentes/formularios-acesso";
export const metadata: Metadata = { title: "Recuperar senha" };
export default function Pagina() {
  return <><h1>Recuperar senha</h1><p className="mb-6 mt-1 text-apagado">Enviaremos um link para o seu e-mail.</p><div className="cartao"><FormRecuperar /></div></>;
}
