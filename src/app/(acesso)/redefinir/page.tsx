import type { Metadata } from "next";
import { FormRedefinir } from "@/componentes/formularios-acesso";
export const metadata: Metadata = { title: "Nova senha", referrer: "no-referrer" };
export default async function Pagina({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <><h1 className="mb-6">Crie uma nova senha</h1><div className="cartao"><FormRedefinir token={typeof token === "string" ? token : ""} /></div></>;
}
