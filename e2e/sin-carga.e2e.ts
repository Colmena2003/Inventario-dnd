// Lo que no se puede bajar (un corte de red, un archivo borrado) no deja huecos rotos ni ventanas esperando para siempre.
//   npx playwright test e2e/sin-carga.e2e.ts

import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const ROTA = 'http://imagenes.test/rota.png';

async function abrir(page: Page, cambiar: (e: { personajes: { nombre: string; imagenUrl?: string; tokenUrl?: string }[] }) => void = () => {}) {
  const c = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' }));
  cambiar(c.estado);
  await page.goto('/');
  const elegir = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
  await (await elegir).setFiles({ name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(c)) });
  await expect(page).toHaveURL(/party=/);
  await page.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
}

test('un retrato que no se baja no deja a la vista la imagen rota', async ({ page }) => {
  await page.route('http://imagenes.test/**', (r) => r.abort());
  await abrir(page, (e) => { for (const p of e.personajes) { p.imagenUrl = ROTA; p.tokenUrl = ROTA; } });
  await expect(page.getByRole('button', { name: 'Añadir personaje' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('img')]
    .filter((i) => i.complete && !i.naturalWidth && getComputedStyle(i).visibility === 'visible' && i.getClientRects().length).length)).toBe(0);
});

test('sin el compendio, el creador lo dice y «Reintentar» lo abre', async ({ page }) => {
  await abrir(page);
  let hayRed = false;
  await page.route(/data\/compendio\/.*\.json|assets\/hechizos-.*\.js/, (r) => (hayRed ? r.continue() : r.abort()));
  // La primera vez que falla un trozo, la página se recarga sola por si hay versión nueva (ui/versionNueva.ts): aquí, ya recargada
  await page.evaluate(() => sessionStorage.setItem('cofre:recarga-por-version', String(Date.now())));
  await page.getByRole('button', { name: 'Añadir personaje' }).click();
  const ventana = page.getByRole('dialog');
  await ventana.getByRole('button', { name: /^Paso a paso/ }).click();
  await ventana.getByRole('button', { name: /Manual del Jugador de 2014/ }).click();
  await ventana.getByRole('button', { name: /Reglas estándar/ }).click();
  await expect(ventana.getByText('No se pudo abrir el compendio')).toBeVisible();
  hayRed = true;
  await ventana.getByRole('button', { name: 'Reintentar' }).click();
  await expect(ventana.getByRole('list', { name: 'Progreso de la creación' })).toBeVisible({ timeout: 15_000 });
});

test('una pantalla abierta por primera vez sin conexión se abre sola al volver', async ({ page, context }) => {
  // Sin la descarga por adelantado, como quien pierde la conexión nada más entrar (y sin la recarga por versión nueva)
  let hayRed = false;
  await page.addInitScript(() => sessionStorage.setItem('cofre:recarga-por-version', String(Date.now())));
  await page.route(/assets\/Conocidos-.*\.js/, (r) => (hayRed ? r.continue() : r.abort()));
  await abrir(page);
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Secciones del cofre' }).click();
  await page.locator('.cajon-item', { hasText: 'Personajes conocidos' }).click();
  await expect(page.getByRole('heading', { name: 'No se pudo abrir los personajes conocidos' })).toBeVisible();
  hayRed = true;
  await context.setOffline(false);
  await expect(page.getByRole('button', { name: 'Apuntar a alguien' })).toBeVisible();
});

test('la ficha de un objeto y su editor se abren sin conexión', async ({ page, context }) => {
  await abrir(page);
  await expect(page.getByRole('button', { name: 'Añadir objeto al alijo' })).toBeVisible();
  // La descarga por adelantado, con el navegador libre
  await expect.poll(() => page.evaluate(() => performance.getEntriesByType('resource').some((x) => /EditorObjeto-/.test(x.name)))).toBe(true);
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Añadir objeto al alijo' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('el creador abierto por primera vez sin conexión avisa, se puede cerrar y se abre al volver', async ({ page, context }) => {
  await abrir(page);
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);
  const boton = page.getByRole('button', { name: 'Añadir personaje' });
  const aviso = page.getByRole('alertdialog', { name: 'No se pudo abrir el creador' });
  await boton.click();
  await expect(aviso).toBeVisible();
  await aviso.getByRole('button', { name: 'Cerrar' }).click();
  await expect(aviso).toBeHidden();
  await expect(boton).toBeVisible();
  await boton.click();
  await expect(aviso).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByRole('button', { name: /^Paso a paso/ })).toBeVisible();
});
