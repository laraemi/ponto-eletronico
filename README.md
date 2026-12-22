# Ponto Eletrônico

Sistema de ponto para empresas brasileiras. **Em construção: fase 1 de 8 concluída.**
Ainda não registra ponto e não tem validade fiscal.

## Como rodar no seu computador

Você precisa apenas do [Node.js](https://nodejs.org) 22.12 ou mais novo. Abra um terminal nesta pasta.

1. Baixe os componentes: `npm install`
2. Crie o banco e os dados fictícios: `npm run preparar`
3. Ligue o sistema: `npm run dev`
4. Abra **http://localhost:3000**

Os passos 1 e 2 são só na primeira vez ou depois de uma atualização. Para desligar, aperte `Ctrl+C` e rode `npm run banco:parar`.

O sistema usa um PostgreSQL próprio, na pasta `.pgdata` e na porta 5433. Se você já tem outro PostgreSQL, ele não é tocado.

## Usuários de teste

A senha de todos é `Ponto@Demo2026`.

| Perfil | E-mail |
|---|---|
| Administrador | admin@demo.com.br |
| RH | rh@demo.com.br |
| Gestor | gestor@demo.com.br |
| Funcionário | funcionario@demo.com.br |

Administrador e RH precisam ativar as duas etapas no primeiro acesso. Use um aplicativo autenticador no celular ou, só para testes, veja o código com o comando abaixo, deixando aberta a tela do QR code:

    npm run codigo -- admin@demo.com.br

**Esqueci a senha:** ainda não há envio de e-mail. A mensagem com o link aparece como arquivo em `storage/emails`.

## Testes

| Comando | O que confere |
|---|---|
| `npm test` | Regras de segurança e banco de dados |
| `npm run test:telas` | As telas, em um navegador real (Edge no Windows) |

Os testes usam um banco separado e não mexem nos seus dados.

## Cuidados

- O arquivo `.env` contém senhas e a chave de criptografia. Não o envie ao GitHub (ele já está no `.gitignore`).
- A pasta `.pgdata` contém os dados. Apagá-la apaga tudo.
- O banco local e os usuários fictícios servem só para desenvolvimento. Em produção, use um PostgreSQL gerenciado, HTTPS e um proxy que defina o IP real em `X-Forwarded-For`.
