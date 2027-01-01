// Las ventanas del Cofre con el teclado y las listas largas del compendio (repaso general, 2026-12-24), con un navegador
// de verdad: al abrir una ventana el foco entra en ella, Tab no se sale, Escape la cierra y el foco vuelve al botón; y el
// compendio pinta sus filas por tandas sin que falte ninguna al bajar.
//   npx playwright test e2e/cofre-ventanas.e2e.ts

import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

async function entrarComoDm(page: Page) {
  const texto = execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' });
  await page.goto('/');
  const elegir = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
  await (await elegir).setFiles({ name: 'prueba-ventanas.json', mimeType: 'application/json', buffer: Buffer.from(texto) });
  await page.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
}

const focoDentro = (page: Page) => page.evaluate(() => !!document.querySelector('[aria-modal="true"]')?.contains(document.activeElement));

test('una ventana se queda el foco mientras está abierta y lo devuelve al cerrarse', async ({ page }) => {
  await entrarComoDm(page);
  const reloj = page.locator('.marca-reloj');
  await reloj.focus();
  await page.keyboard.press('Enter');
  const ventana = page.getByRole('dialog', { name: 'El reloj de la campaña' });
  await expect(ventana).toBeVisible();
  expect(await focoDentro(page)).toBe(true);
  // Más vueltas que controles tiene, hacia delante y hacia atrás
  for (const tecla of ['Tab', 'Shift+Tab']) for (let i = 0; i < 16; i++) { await page.keyboard.press(tecla); expect(await focoDentro(page)).toBe(true); }
  await page.keyboard.press('Escape');
  await expect(ventana).toBeHidden();
  await expect(reloj).toBeFocused();
});

test('los PV, abiertos con el teclado, devuelven el foco a su botón con Escape', async ({ page }) => {
  await entrarComoDm(page);
  const boton = page.locator('.vida-boton').first();
  await boton.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.vida-panel input')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.vida-panel')).toBeHidden();
  await expect(boton).toBeFocused();
});

test('al recargar se sigue en la misma sección y Atrás va a la anterior, sin perder lo que se escribe', async ({ page }) => {
  await entrarComoDm(page);
  const ir = async (s: string) => { await page.getByRole('button', { name: 'Secciones del cofre' }).click(); await page.locator('.cajon-item', { hasText: s }).click(); };
  const titulo = page.locator('.top-seccion');
  await ir('Diario');
  await ir('Despensa');
  await page.reload();
  await expect(titulo).toHaveText('Despensa');
  await page.goBack();
  await expect(titulo).toHaveText('Diario de la party');
  await page.goBack();
  await expect(titulo).toHaveText('Inventario grupal');
  await page.goForward();
  await expect(titulo).toHaveText('Diario de la party');
  // Con una ventana abierta no cambia lo de debajo
  await ir('Despensa');
  await page.getByRole('button', { name: 'Añadir comida' }).click();
  await page.getByRole('dialog').getByLabel('Cantidad').fill('7');
  await page.goBack();
  await expect(titulo).toHaveText('Despensa');
  await expect(page.getByRole('dialog').getByLabel('Cantidad')).toHaveValue('7');
});

test('una casilla de número deja escribir y se corrige al salir de ella', async ({ page }) => {
  await entrarComoDm(page);
  await page.getByRole('button', { name: 'Secciones del cofre' }).click();
  await page.locator('.cajon-item', { hasText: 'Despensa' }).click();
  await page.getByRole('button', { name: 'Añadir comida' }).click();
  const cantidad = page.getByRole('dialog').getByLabel('Cantidad');
  // Borrar el 1 y poner 5 dejaba 15
  for (const [escrito, queda] of [['5', '5'], ['', '1'], ['-3', '1'], ['12', '12']]) {
    await cantidad.press('Control+a');
    await cantidad.press('Delete');
    await cantidad.pressSequentially(escrito);
    await expect(cantidad).toHaveValue(escrito);
    await cantidad.press('Tab');
    await expect(cantidad).toHaveValue(queda);
  }
});

test('el compendio pinta los objetos mágicos por tandas y al bajar del todo sale el último', async ({ page }) => {
  await entrarComoDm(page);
  await page.getByRole('button', { name: 'Secciones del cofre' }).click();
  await page.locator('.cajon-item', { hasText: 'Compendio' }).click();
  await page.locator('.cp-carta', { hasText: 'Objetos mágicos' }).click();
  const filas = page.locator('.comp-fila');
  await expect(filas.first()).toBeVisible();
  const total = Number((await page.locator('.comp-lista-cab h1 small').textContent())!.replace(/\D/g, ''));
  expect(total).toBeGreaterThan(1000);
  expect(await filas.count()).toBeLessThan(400);
  await expect(async () => {
    await page.locator('.comp-tabla').evaluate((e) => { e.scrollTop = e.scrollHeight; });
    expect(await filas.count()).toBe(total);
  }).toPass();
  await expect(filas.last()).toBeInViewport();
});

test('un editor con algo escrito pregunta antes de cerrarse; sin tocar nada, se cierra', async ({ page }) => {
  await entrarComoDm(page);
  await page.getByRole('button', { name: 'Secciones del cofre' }).click();
  await page.locator('.cajon-item', { hasText: 'Tiendas' }).click();
  const nueva = page.getByRole('button', { name: 'Nueva tienda' }), editor = page.getByRole('dialog', { name: 'Crear tienda' });
  const pregunta = page.getByRole('alertdialog', { name: '¿Cerrar sin guardar?' });
  await nueva.click();
  await expect(editor).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(editor).toBeHidden();
  await nueva.click();
  await editor.getByLabel('Nombre de la tienda').fill('La forja');
  await page.keyboard.press('Escape');
  await expect(pregunta).toBeVisible();
  await pregunta.getByRole('button', { name: 'Seguir editando' }).click();
  await expect(editor.getByLabel('Nombre de la tienda')).toHaveValue('La forja');
  await editor.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await pregunta.getByRole('button', { name: 'Cerrar sin guardar' }).click();
  await expect(editor).toBeHidden();
});

test('lo que se escribe en el diario sigue ahí al volver de otra pantalla', async ({ page }) => {
  await entrarComoDm(page);
  const ir = async (seccion: string) => { await page.getByRole('button', { name: 'Secciones del cofre' }).click(); await page.locator('.cajon-item', { hasText: seccion }).click(); };
  await ir('Diario');
  await page.getByRole('button', { name: 'Nuevo documento' }).click();
  const texto = page.locator('.di-campo-texto textarea');
  await texto.fill('Lo que pasó hoy');
  await ir('Tiendas');
  await expect(texto).toBeHidden();
  await ir('Diario');
  await expect(texto).toHaveValue('Lo que pasó hoy');
  // «Cancelar» lo deja de verdad
  await page.locator('.di-editor').getByRole('button', { name: 'Cancelar' }).click();
  await ir('Tiendas');
  await ir('Diario');
  await expect(texto).toBeHidden();
});
