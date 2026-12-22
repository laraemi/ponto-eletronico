"use client";
import { useActionState, useOptimistic, useState, useTransition } from "react";
import * as acoes from "@/acoes/usuarios";
import { Aviso, Campo, Enviar } from "./basicos";

type Opcao = { valor: string; nome: string };
type Inicial = { nome: string; email: string; perfil: string; ativo: boolean };

function SenhaGerada({ senha }: { senha: string }) {
  return <p className="rounded-lg bg-suave p-4 text-sm">Senha temporária: <code data-testid="senha-temporaria" className="select-all font-bold">{senha}</code><br /><span className="text-apagado">Entregue à pessoa por um meio seguro. Não será mostrada de novo.</span></p>;
}

function Campos({ v, perfis }: { v: Partial<Record<string, string>>; perfis: Opcao[] }) {
  return (
    <>
      <Campo rotulo="Nome completo" name="nome" required maxLength={120} defaultValue={v.nome} />
      <Campo rotulo="E-mail" name="email" type="email" required defaultValue={v.email} />
      <div><label htmlFor="perfil" className="text-sm font-semibold">Perfil</label>
        <select id="perfil" name="perfil" defaultValue={v.perfil ?? "FUNCIONARIO"} className="campo">{perfis.map((p) => <option key={p.valor} value={p.valor}>{p.nome}</option>)}</select></div>
    </>
  );
}

export function FormCriarUsuario({ perfis }: { perfis: Opcao[] }) {
  const [e, acao] = useActionState(acoes.criar, {});
  return (
    <form action={acao} className="space-y-4">
      <Aviso erro={e.erro} ok={e.ok} />{e.senha && <SenhaGerada senha={e.senha} />}
      <div className="space-y-4" key={JSON.stringify(e.valores ?? e.senha ?? "")}><Campos v={e.valores ?? {}} perfis={perfis} /></div>
      <Enviar>Criar usuário</Enviar>
    </form>
  );
}

export function FormAlterarUsuario({ id, inicial, perfis }: { id: string; inicial: Inicial; perfis: Opcao[] }) {
  const [e, acao] = useActionState(acoes.alterar.bind(null, id), {});
  const v = e.valores ?? { ...inicial, ativo: inicial.ativo ? "on" : "" };
  return (
    <form action={acao} className="space-y-4">
      <Aviso erro={e.erro} ok={e.ok} />
      <div className="space-y-4" key={JSON.stringify(v)}>
        <Campos v={v} perfis={perfis} />
        <label className="flex min-h-11 items-center gap-3 text-sm font-semibold"><input type="checkbox" name="ativo" defaultChecked={v.ativo === "on"} className="size-5 accent-marca" />Conta ativa</label>
      </div>
      <Enviar>Salvar</Enviar>
    </form>
  );
}

export function AcoesSensiveis({ id, duasEtapas }: { id: string; duasEtapas: boolean }) {
  const [e, setE] = useState<acoes.EstadoUsuario>({});
  const [ocupado, iniciar] = useTransition();
  const rodar = (pergunta: string, f: (id: string) => Promise<acoes.EstadoUsuario>) => {
    if (confirm(pergunta)) iniciar(async () => setE(await f(id)));
  };
  return (
    <div className="space-y-4">
      <Aviso erro={e.erro} ok={e.ok} />{e.senha && <SenhaGerada senha={e.senha} />}
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={ocupado} className="botao botao-secundario" onClick={() => rodar("Gerar uma nova senha? A atual deixa de valer e a pessoa será desconectada.", acoes.novaSenha)}>Gerar senha temporária</button>
        {duasEtapas && <button type="button" disabled={ocupado} className="botao botao-secundario text-perigo" onClick={() => rodar("Remover as duas etapas? Confirme antes a identidade da pessoa.", acoes.removerDuasEtapas)}>Remover duas etapas</button>}
      </div>
    </div>
  );
}

export function ChavePermissao({ perfil, permissao, concedida, fixa, rotulo }: { perfil: string; permissao: string; concedida: boolean; fixa: boolean; rotulo: string }) {
  const [valor, otimista] = useOptimistic(concedida);
  const [erro, setErro] = useState<string>();
  const [ocupado, iniciar] = useTransition();
  return (
    <span className="inline-grid min-h-11 place-items-center">
      <input type="checkbox" aria-label={rotulo} checked={valor} disabled={fixa || ocupado} className="size-5 accent-marca"
        onChange={(ev) => { const novo = ev.target.checked; iniciar(async () => { otimista(novo); setErro((await acoes.definirPermissao(perfil, permissao, novo)).erro); }); }} />
      {erro && <span role="alert" className="text-xs text-perigo">{erro}</span>}
    </span>
  );
}
