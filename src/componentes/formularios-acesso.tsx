"use client";
import Link from "next/link";
import { useActionState } from "react";
import * as acoes from "@/acoes/acesso";
import { Aviso, Campo, Enviar } from "./basicos";

const DICA = "Pelo menos 10 caracteres, misturando maiúsculas, minúsculas, números ou símbolos.";

export function FormEntrar({ aviso }: { aviso?: string }) {
  const [e, acao] = useActionState(acoes.entrar, {});
  return (
    <form action={acao} className="space-y-4">
      <Aviso erro={e.erro} ok={aviso} />
      <Campo rotulo="E-mail" name="email" type="email" autoComplete="username" required defaultValue={e.email} key={e.email} />
      <Campo rotulo="Senha" name="senha" type="password" autoComplete="current-password" required />
      <div className="flex items-center justify-between gap-4"><Link href="/recuperar" className="link text-sm">Esqueci a senha</Link><Enviar>Entrar</Enviar></div>
    </form>
  );
}

export function FormVerificar() {
  const [e, acao] = useActionState(acoes.verificar, {});
  return (
    <form action={acao} className="space-y-4">
      <Aviso erro={e.erro} />
      <Campo rotulo="Código" name="codigo" autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} required autoFocus
        dica="Sem o celular? Digite um dos seus códigos de recuperação." />
      <Enviar className="botao-principal w-full">Confirmar</Enviar>
    </form>
  );
}

export function ConfigurarDuasEtapas({ qr, segredo }: { qr: string | null; segredo: string | null }) {
  const [e, acao] = useActionState(acoes.ativarSegundoFator, {});
  if (e.codigos) {
    return (
      <div className="space-y-4">
        <Aviso ok="Verificação em duas etapas ativada." />
        <p className="text-sm">Guarde estes códigos em lugar seguro. Cada um entra uma vez, caso você perca o celular. <strong>Eles não serão mostrados de novo.</strong></p>
        <ul data-testid="codigos" className="grid grid-cols-1 gap-2 rounded-lg bg-suave p-4 font-mono text-sm sm:grid-cols-2">{e.codigos.map((c) => <li key={c}>{c}</li>)}</ul>
        <a href="/inicio" className="botao botao-principal w-full">Já guardei, continuar</a>
      </div>
    );
  }
  if (!qr || !segredo) return <p>As duas etapas já estão ativas. <a className="link" href="/inicio">Ir para o início</a></p>;
  return (
    <form action={acao} className="space-y-4">
      <ol className="list-decimal space-y-1 pl-5 text-sm">
        <li>Instale um aplicativo autenticador, como Google Authenticator ou Microsoft Authenticator.</li>
        <li>Leia o QR code com ele.</li>
        <li>Digite abaixo o código de 6 números.</li>
      </ol>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={qr} alt="QR code para o aplicativo autenticador" width={200} height={200} className="mx-auto rounded-xl bg-white p-2" />
      <details className="text-sm"><summary className="font-semibold text-marca">Não consigo ler o QR code</summary><p className="mt-2">Digite esta chave no aplicativo:</p><code data-testid="segredo" className="mt-1 block break-all rounded-lg bg-suave p-3">{segredo}</code></details>
      <Aviso erro={e.erro} />
      <Campo rotulo="Código" name="codigo" inputMode="numeric" autoComplete="one-time-code" required />
      <Enviar className="botao-principal w-full">Ativar</Enviar>
    </form>
  );
}

export function FormTrocarSenha() {
  const [e, acao] = useActionState(acoes.trocarSenha, {});
  return (
    <form action={acao} className="space-y-4">
      <Aviso {...e} />
      <Campo rotulo="Senha atual" name="atual" type="password" autoComplete="current-password" required />
      <Campo rotulo="Nova senha" name="nova" type="password" autoComplete="new-password" required dica={DICA} />
      <Campo rotulo="Repita a nova senha" name="repetir" type="password" autoComplete="new-password" required />
      <Enviar>Alterar senha</Enviar>
    </form>
  );
}

export function FormRecuperar() {
  const [e, acao] = useActionState(acoes.pedirRedefinicao, {});
  return (
    <form action={acao} className="space-y-4">
      <Aviso {...e} />
      <Campo rotulo="E-mail" name="email" type="email" autoComplete="username" required />
      <Enviar className="botao-principal w-full">Enviar link</Enviar>
      <Link href="/entrar" className="link block text-center text-sm">Voltar para a entrada</Link>
    </form>
  );
}

export function FormRedefinir({ token }: { token: string }) {
  const [e, acao] = useActionState(acoes.redefinirSenha, {});
  return (
    <form action={acao} className="space-y-4">
      <Aviso erro={e.erro} />
      <input type="hidden" name="token" value={token} />
      <Campo rotulo="Nova senha" name="nova" type="password" autoComplete="new-password" required dica={DICA} />
      <Campo rotulo="Repita a nova senha" name="repetir" type="password" autoComplete="new-password" required />
      <Enviar className="botao-principal w-full">Salvar nova senha</Enviar>
    </form>
  );
}
