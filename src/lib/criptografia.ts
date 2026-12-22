import { createCipheriv, createDecipheriv, createHash, randomBytes, randomInt } from "node:crypto";

function chave() {
  const k = Buffer.from(process.env.CHAVE_CRIPTOGRAFIA ?? "", "base64");
  if (k.length !== 32) throw new Error("CHAVE_CRIPTOGRAFIA ausente ou inválida (32 bytes em base64).");
  return k;
}

/** AES-256-GCM. O contexto (ex.: id do usuário) impede reaproveitar o texto cifrado em outro registro. */
export function cifrar(texto: string, contexto: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", chave(), iv).setAAD(Buffer.from(contexto));
  const dados = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return `v1.${Buffer.concat([iv, c.getAuthTag(), dados]).toString("base64url")}`;
}

export function decifrar(cifrado: string, contexto: string) {
  const [versao, corpo] = cifrado.split(".");
  if (versao !== "v1" || !corpo) throw new Error("Formato cifrado desconhecido.");
  const b = Buffer.from(corpo, "base64url");
  const d = createDecipheriv("aes-256-gcm", chave(), b.subarray(0, 12), { authTagLength: 16 })
    .setAAD(Buffer.from(contexto))
    .setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}

export const sha256 = (texto: string) => createHash("sha256").update(texto).digest("hex");
export const gerarToken = () => randomBytes(32).toString("base64url");

const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem 0, 1, I e O
const sortear = (n: number) => Array.from({ length: n }, () => ALFABETO[randomInt(ALFABETO.length)]).join("");

export const gerarCodigoRecuperacao = () => `${sortear(5)}-${sortear(5)}-${sortear(5)}`;
export const normalizarCodigo = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, "");
export const gerarSenhaTemporaria = () => `Tmp-${sortear(6)}-${sortear(6)}`;
