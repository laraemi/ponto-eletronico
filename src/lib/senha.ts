import { hash, verify } from "@node-rs/argon2";

// Parâmetros recomendados pela OWASP para Argon2id (padrão da biblioteca: argon2id).
const opcoes = { memoryCost: 19456, timeCost: 2, parallelism: 1 };

export const gerarHashSenha = (senha: string) => hash(senha, opcoes);

let hashFicticio: Promise<string> | undefined;
/** Sem hash (e-mail inexistente), gasta o mesmo tempo para não revelar quem tem conta. */
export async function conferirSenha(hashSalvo: string | null, senha: string) {
  hashFicticio ??= gerarHashSenha("senha-que-ninguem-usa");
  const ok = await verify(hashSalvo ?? (await hashFicticio), senha);
  return hashSalvo !== null && ok;
}

/** Retorna a mensagem de erro, ou null se a senha servir. */
export function validarSenhaNova(senha: string, email: string): string | null {
  if (senha.length < 10) return "Use pelo menos 10 caracteres.";
  if (senha.length > 128) return "Use no máximo 128 caracteres.";
  const tipos = [/[a-zà-ú]/, /[A-ZÀ-Ú]/, /\d/, /[^A-Za-zÀ-ú\d]/].filter((r) => r.test(senha)).length;
  if (tipos < 3) return "Misture ao menos três tipos: maiúsculas, minúsculas, números e símbolos.";
  const usuario = email.split("@")[0]!;
  if (usuario.length >= 4 && senha.toLowerCase().includes(usuario)) return "A senha não pode conter o seu e-mail.";
  return null;
}
