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

test('una foto que no se puede abrir lo dice, y soltar un archivo fuera de sitio no saca de la página', async ({ page }) => {
  await entrarComoDm(page);
  await page.getByRole('button', { name: 'Secciones del cofre' }).click();
  await page.locator('.cajon-item', { hasText: 'Diario' }).click();
  await page.getByRole('button', { name: 'Nuevo documento' }).click();
  await page.locator('.di-editor input[type=file]').setInputFiles({ name: 'foto.heic', mimeType: 'image/heic', buffer: Buffer.from('esto no se abre') });
  await expect(page.getByText('«foto.heic» no se puede abrir como imagen')).toBeVisible();
  const parados = await page.evaluate(() => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File(['x'], 'mapa.png', { type: 'image/png' }));
    return ['dragover', 'drop'].map((t) => {
      const e = new DragEvent(t, { bubbles: true, cancelable: true, dataTransfer });
      document.body.dispatchEvent(e);
      return e.defaultPrevented;
    });
  });
  expect(parados).toEqual([true, true]);
});

test('lo que se escribe mientras sube la portada de una campaña no se pierde', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Nueva campaña/ }).click();
  const portada = page.locator('.camp-portada-campo input[type=file]'), nombre = page.getByLabel('Nombre de la campaña');
  await portada.setInputFiles({ name: 'foto.heic', mimeType: 'image/heic', buffer: Buffer.from('esto no se abre') });
  await expect(page.getByRole('alert')).toContainText('no se puede abrir como imagen');
  // Una subida lenta: la imagen tarda en abrirse
  await page.evaluate(() => {
    const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')!;
    Object.defineProperty(HTMLImageElement.prototype, 'src', { ...d, set(v: string) { if (v.startsWith('blob:')) setTimeout(() => d.set!.call(this, v), 1000); else d.set!.call(this, v); } });
  });
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 8; return c.toDataURL('image/png').split(',')[1]; });
  await portada.setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await nombre.fill('La mina perdida');
  await expect(page.getByRole('button', { name: 'Quitar portada' })).toBeVisible();
  await expect(nombre).toHaveValue('La mina perdida');
});
