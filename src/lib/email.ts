import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Enquanto não há servidor de e-mail configurado (fase 5), as mensagens viram arquivos em storage/emails.
 * Em produção isso é recusado, para que nenhum link de senha fique gravado em disco.
 */
export async function enviarEmail(para: string, assunto: string, texto: string) {
  if (process.env.APP_URL?.startsWith("https://")) {
    console.error("E-mail não enviado: configure um servidor de e-mail.");
    return;
  }
  const pasta = path.join(process.cwd(), "storage", "emails");
  await mkdir(pasta, { recursive: true });
  await writeFile(path.join(pasta, `${Date.now()}.txt`), `Para: ${para}\nAssunto: ${assunto}\n\n${texto}\n`);
}
