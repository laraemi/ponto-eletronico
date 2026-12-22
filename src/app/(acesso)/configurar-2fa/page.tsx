import type { Metadata } from "next";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { ConfigurarDuasEtapas } from "@/componentes/formularios-acesso";
import { obterDb } from "@/lib/db";
import { obterSessao } from "@/lib/sessao";
import { uriTotp } from "@/lib/totp";
import { prepararSegundoFator } from "@/servicos/autenticacao";
export const metadata: Metadata = { title: "Ativar duas etapas" };
export default async function Pagina() {
  const s = await obterSessao();
  if (!s) redirect("/entrar");
  // Não redireciona quando já está ativo: logo após ativar, a tela ainda mostra os códigos de recuperação.
  const segredo = s.usuario.totpAtivadoEm ? null : await prepararSegundoFator(obterDb(), s.usuarioId);
  const qr = segredo ? await QRCode.toDataURL(uriTotp(segredo, s.usuario.email), { margin: 1, width: 400 }) : null;
  return <><h1>Proteja sua conta</h1><p className="mb-6 mt-1 text-apagado">Além da senha, o sistema pedirá um código do seu celular.</p><div className="cartao"><ConfigurarDuasEtapas qr={qr} segredo={segredo} /></div></>;
}
