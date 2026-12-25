// Una persona nueva crea su primer personaje con «Paso a paso», de la edición al resumen, y lo ve en la ficha y en la Mesa.
//   npx playwright test e2e/creador-completo.e2e.ts

import { expect, test, type Page } from '@playwright/test';

/** Campaña nueva y el asistente abierto en Origen, con las reglas de esa edición. */
async function abrirCreador(page: Page, manual: RegExp) {
  await page.goto('/');
  await page.locator('.camp-carta.nueva').click();
  await page.getByRole('dialog').getByRole('textbox').first().fill('La torre');
  const hecho = page.getByRole('dialog').getByRole('button', { name: 'Hecho' });
  for (let i = 0; i < 6 && !(await hecho.isVisible()); i++) { await page.getByRole('dialog').getByRole('button').last().click(); await page.waitForTimeout(700); }
  await hecho.click();
  await page.getByRole('button', { name: 'Crear un personaje' }).click();
  const cw = page.getByRole('dialog');
  const boton = (t: RegExp) => cw.locator('button:visible', { hasText: t });
  await boton(/Paso a paso/).click();
  await boton(manual).first().click();
  await boton(/Reglas estándar/).click();
  await expect(boton(/^H?\s*Human/).first()).toBeVisible({ timeout: 20_000 });
  return { cw, boton };
}

test('una clériga de 2024 con trasfondo de otro libro: equipo, características, conjuros y Mesa', async ({ page }) => {
  test.setTimeout(120_000);
  const { cw, boton } = await abrirCreador(page, /Manual del Jugador revisado/);
  const etapa = (t: RegExp) => boton(t).first().click();
  const pendientes = cw.locator('.cw-pie-cuenta');

  // Origen: el trasfondo es de Eberron, no del Manual
  await cw.getByRole('textbox', { name: 'Nombre' }).fill('Tiana');
  await boton(/^H?\s*Human/).first().click();
  await boton(/^Acrobacias/).first().click();
  await boton(/^Mediano$/).first().click();
  await boton(/Tough/).first().click();
  await boton(/^Trasfondo/).click();
  await expect(cw.getByText('Manual del Jugador · XPHB')).toBeVisible();
  await boton(/House Kundarak Heir/).click();

  await etapa(/Clase/);
  await expect(boton(/^Monje/)).toContainText('DES y SAB');
  await boton(/^Clérigo/).click();
  await boton(/^Medicina/).click();
  await boton(/^Religión/).click();
  await boton(/Protector/).first().click();

  // Características: la matriz empieza con lo más alto en Sabiduría, la principal
  await etapa(/Características/);
  await boton(/Matriz estándar/).click();
  await expect(cw.getByRole('combobox', { name: 'Sabiduría' })).toHaveValue('15');
  await expect(cw.locator('.cw-car', { hasText: 'Sabiduría' })).toContainText('Principal');
  await cw.locator('.cw-car', { hasText: 'Constitución' }).getByRole('button', { name: '+2' }).click();
  await cw.locator('.cw-car', { hasText: 'Inteligencia' }).getByRole('button', { name: '+1' }).click();

  await etapa(/Conjuros/);
  for (let i = 0; i < 3; i++) await boton(/^\+ Elegir/).first().click();
  await boton(/^Nivel 1/).click();
  for (let i = 0; i < 4; i++) await boton(/^\+ Elegir/).first().click();

  // Equipo: el del trasfondo son 10 PO con las cosas o 50 PO
  await etapa(/Equipo/);
  await boton(/Elegir esta/).nth(0).click();
  await boton(/Elegir esta/).filter({ hasText: "Thieves' Tools" }).click();
  await boton(/Confirmar el equipo/).click();

  // Lo que falta lleva a donde está: la característica de la marca, en el trasfondo
  await expect(pendientes).toHaveText('1 decisión pendiente');
  await pendientes.click();
  await expect(cw.getByRole('tab', { name: /^Trasfondo/ })).toHaveAttribute('aria-selected', 'true');
  await boton(/^(Sabiduría|SAB)$/).last().click();
  await expect(pendientes).toHaveText('Todo decidido');

  await etapa(/Resumen/);
  await cw.locator('.cw-pie .btn.pri').click();
  await expect(cw).toBeHidden();
  await expect(page.locator('main')).toContainText('Tiana');
  await page.evaluate(() => { location.hash = 'mesa'; });
  await expect(page.locator('.bm')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: /Grupo/ }).first()).toBeVisible();
});

test('un artífice de 2014 flojo y cargado: elige herramientas, repite arma y lo que no puede cargar va al alijo', async ({ page }) => {
  test.setTimeout(120_000);
  const { cw, boton } = await abrirCreador(page, /Manual del Jugador\b(?! revisado)/);
  await cw.getByRole('textbox', { name: 'Nombre' }).fill('Tuerca');
  await boton(/^H?\s*Human/).first().click();
  await boton(/^[HV]?\s*Human$/).last().click();
  await boton(/^Trasfondo/).click();
  await boton(/^C?\s*Criminal/).first().click();
  await boton(/^Juego de dados$/).click();

  await boton(/Clase/).first().click();
  await boton(/^Artífice/).click();
  await expect(cw.getByText('Constitución e Inteligencia')).toBeVisible();
  await boton(/^Arcanos/).click();
  await boton(/^Historia/).click();
  await boton(/^Útiles de alquimista/).click();

  await boton(/Características/).first().click();
  await boton(/Matriz estándar/).click();
  await boton(/Conjuros/).first().click();
  for (let i = 0; i < 2; i++) await boton(/^\+ Elegir/).first().click();

  await boton(/Equipo/).first().click();
  await expect(cw.getByText('2 armas sencillas (0 / 2)')).toBeVisible();
  for (let i = 0; i < 2; i++) await boton(/Greatclub/).first().click();
  await expect(boton(/2 × Greatclub/)).toBeVisible();
  await boton(/Elegir esta/).filter({ hasText: 'Scale Mail' }).click();
  await expect(cw.getByText(/Es más de lo que puede cargar/)).toBeVisible();
  await boton(/Confirmar el equipo/).click();
  await boton(/Resumen/).first().click();
  await expect(cw.getByText(/Se quedará en el alijo de la party/)).toBeVisible();
  await cw.locator('.cw-pie .btn.pri').click();
  await expect(cw).toBeHidden();
  await expect(page.locator('main')).toContainText('Tuerca');

  // Lo elegido está en la ficha
  await page.keyboard.press('5'); // el atajo de Estadísticas
  await page.locator('.est-vista').last().click(); // Desglose
  const herramientas = page.locator('.est-fila', { hasText: 'Herramientas' }).first();
  await expect(herramientas).toContainText(/juego de dados/i);
  await expect(herramientas).toContainText(/útiles de alquimista/i);
  await expect(herramientas).toContainText(/herramientas de ladrón/i);
});
