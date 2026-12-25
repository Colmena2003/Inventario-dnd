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
