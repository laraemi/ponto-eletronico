import { Secret, TOTP } from "otpauth";

const PERIODO = 30;
const criar = (segredo: string, email = "") =>
  new TOTP({ issuer: "Ponto Eletrônico", label: email, algorithm: "SHA1", digits: 6, period: PERIODO, secret: Secret.fromBase32(segredo) });

export const gerarSegredoTotp = () => new Secret({ size: 20 }).base32;
export const uriTotp = (segredo: string, email: string) => criar(segredo, email).toString();
export const codigoAtual = (segredo: string, agora = Date.now()) => criar(segredo).generate({ timestamp: agora });

/** Devolve o passo de tempo do código (aceita ±30 s de diferença) ou null se for inválido. */
export function passoDoCodigo(segredo: string, codigo: string, agora = Date.now()): number | null {
  if (!/^\d{6}$/.test(codigo)) return null;
  const delta = criar(segredo).validate({ token: codigo, timestamp: agora, window: 1 });
  return delta === null ? null : Math.floor(agora / 1000 / PERIODO) + delta;
}
