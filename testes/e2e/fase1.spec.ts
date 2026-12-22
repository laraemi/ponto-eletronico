import { expect, test as base, type Page } from "@playwright/test";
import { criarDb, type Db } from "@/lib/db";
import { codigoAtual } from "@/lib/totp";
import { cenario, SENHA } from "../integracao/apoio";

const test = base.extend<{ erros: string[] }, { db: Db }>({
  db: [async ({}, use) => { const db = criarDb(); await use(db); await db.$disconnect(); }, { scope: "worker" }],
  // Qualquer erro no console (hidratação, política de conteúdo) reprova o teste.
  erros: [async ({ page }, use) => {
    const erros: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") erros.push(m.text()); });
    page.on("pageerror", (e) => erros.push(String(e)));
    await use(erros);
    expect(erros).toEqual([]);
  }, { auto: true }],
});

async function entrar(page: Page, email: string, senha = SENHA) {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(senha);
  await page.getByRole("button", { name: "Entrar" }).click();
}
async function configurar(page: Page) {
  await page.waitForURL("**/configurar-2fa");
  await page.getByText("Não consigo ler o QR code").click();
  const segredo = (await page.getByTestId("segredo").textContent())!;
  await page.getByLabel("Código").fill(codigoAtual(segredo));
  await page.getByRole("button", { name: "Ativar" }).click();
  await expect(page.getByTestId("codigos").getByRole("listitem")).toHaveCount(8);
  await page.getByRole("link", { name: "Já guardei, continuar" }).click();
  await page.waitForURL("**/inicio");
  return segredo;
}

test("funcionário entra, vê o relógio e não alcança a administração", async ({ page, db }, info) => {
  const u = await (await cenario(db)).criar("FUNCIONARIO");
  await page.goto("/usuarios");
  await expect(page).toHaveURL(/entrar/);
  await entrar(page, u.email);
  await page.waitForURL("**/inicio");
  const antes = await page.getByTestId("relogio").textContent();
  await expect(page.getByTestId("relogio")).not.toHaveText(antes!);
  await expect(page.getByRole("link", { name: "Usuários" })).toHaveCount(0);
  for (const c of ["/usuarios", "/usuarios/novo", `/usuarios/${u.id}`, "/permissoes", "/auditoria"]) {
    await page.goto(c);
    await expect(page).toHaveURL(/sem-acesso/);
  }
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/inicio");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.screenshot({ path: info.outputPath("celular.png"), fullPage: true });
  await page.getByRole("button", { name: "Sair" }).click();
  await page.waitForURL("**/entrar");
  await page.goto("/inicio");
  await expect(page).toHaveURL(/entrar/);
});

test("o relógio ignora a hora do computador", async ({ page, db }) => {
  const u = await (await cenario(db)).criar("FUNCIONARIO");
  await page.addInitScript(() => { const real = Date.now; Date.now = () => real() + 3 * 3_600_000; });
  await entrar(page, u.email);
  await page.waitForURL("**/inicio");
  const esperado = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
  await page.waitForTimeout(1000);
  const lido = (await page.getByTestId("relogio").textContent())!.slice(0, 5);
  expect([esperado.format(Date.now()), esperado.format(Date.now() - 3000)]).toContain(lido);
});

test("administrador ativa duas etapas, cria usuário e consulta a auditoria", async ({ page, db, browser }, info) => {
  const c = await cenario(db);
  const admin = await c.criar("ADMIN");
  await entrar(page, admin.email);
  await configurar(page);
  await page.screenshot({ path: info.outputPath("inicio.png"), fullPage: true });

  await page.getByRole("link", { name: "Usuários" }).click();
  await page.getByRole("link", { name: "Novo usuário" }).click();
  await page.getByLabel("Nome completo").fill("Maria Nova");
  await page.getByLabel("E-mail").fill(admin.email);
  await page.getByRole("button", { name: "Criar usuário" }).click();
  await expect(page.getByText("Este e-mail não está disponível.")).toBeVisible();
  await expect(page.getByLabel("Nome completo")).toHaveValue("Maria Nova");
  const email = `maria-${admin.id}@teste.local`;
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: "Criar usuário" }).click();
  const temporaria = (await page.getByTestId("senha-temporaria").textContent())!;

  const outra = await (await browser.newContext()).newPage();
  await entrar(outra, email, temporaria);
  await outra.waitForURL("**/trocar-senha");
  await outra.goto("/inicio");
  await expect(outra).toHaveURL(/trocar-senha/);
  await outra.getByLabel("Senha atual").fill(temporaria);
  await outra.getByLabel("Nova senha", { exact: true }).fill("Girafa#Verde88");
  await outra.getByLabel("Repita a nova senha").fill("Girafa#Verde88");
  await outra.getByRole("button", { name: "Alterar senha" }).click();
  await outra.waitForURL("**/inicio");

  await page.goto("/usuarios?busca=maria");
  await page.getByRole("link", { name: "Maria Nova" }).click();
  await page.getByLabel("Conta ativa").uncheck();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Alterações salvas.")).toBeVisible();
  await expect(page.getByLabel("Conta ativa")).not.toBeChecked();
  await outra.goto("/inicio");
  await expect(outra).toHaveURL(/entrar/);

  await page.goto("/auditoria");
  await expect(page.getByRole("cell", { name: "Criou usuário" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Alterou usuário" })).toBeVisible();
  await page.screenshot({ path: info.outputPath("auditoria.png"), fullPage: true });
  await page.getByRole("button", { name: /modo claro e escuro/ }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.goto("/usuarios");
  await page.screenshot({ path: info.outputPath("usuarios-escuro.png"), fullPage: true });
});

test("RH precisa do código a cada entrada", async ({ page, db }) => {
  const rh = await (await cenario(db)).criar("RH");
  await entrar(page, rh.email);
  const segredo = await configurar(page);
  await page.getByRole("button", { name: "Sair" }).click();
  await page.waitForURL("**/entrar");
  await entrar(page, rh.email);
  await page.waitForURL("**/verificar");
  await page.goto("/usuarios");
  await expect(page).toHaveURL(/verificar/);
  await page.getByLabel("Código").fill("000000");
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.getByText(/Código incorreto/)).toBeVisible();
  await page.getByLabel("Código").fill(codigoAtual(segredo, Date.now() + 30_000));
  await page.getByRole("button", { name: "Confirmar" }).click();
  await page.waitForURL("**/inicio");
});

test("mudança de permissão vale na hora", async ({ page, db }) => {
  const c = await cenario(db);
  const admin = await c.criar("ADMIN");
  await entrar(page, admin.email);
  await configurar(page);
  await page.goto("/permissoes");
  await expect(page.getByLabel("Configurar permissões: Administrador")).toBeDisabled();
  const caixa = page.getByLabel("Consultar a auditoria: RH");
  await caixa.check();
  await expect(caixa).toBeEnabled();
  await page.reload();
  await expect(caixa).toBeChecked();
});
