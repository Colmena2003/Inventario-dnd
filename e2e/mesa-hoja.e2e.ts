// La hoja de personaje sobre el tablero: se abre desde el token del mapa y desde la barra de mano, se reduce y vuelve como
// estaba, y una salvación con ventaja llega al registro con sus dos dados.
//   npx playwright test e2e/mesa-hoja.e2e.ts

import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';

test.use({ actionTimeout: 10_000 });
const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

test('la hoja se abre desde el mapa y desde la barra, se minimiza y tira', async ({ page }) => {
  const c = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as { estado: Record<string, unknown> & { personajes: { id: string; nombre: string }[] } };
  const pj = c.estado.personajes[0];
  c.estado.escenas = [{ id: 'esc-prado', nombre: 'Prado del castillo', visible: true, cuadricula: { px: 70 }, creada: 1, actualizada: 1 }];
  c.estado.mesa = { activa: 'esc-prado' };
  c.estado.fichas = [{ id: 'ficha-1', escenaId: 'esc-prado', actorId: pj.id, x: 14, y: 4, creada: 1, actualizada: 1 }];
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/');
  const elegir = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
  await (await elegir).setFiles({ name: 'hoja.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(c)) });
  await expect(page).toHaveURL(/party=/);
  await page.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
  const u = new URL(page.url());
  await page.goto(`${u.pathname}${u.search}#mesa`);
  await page.reload();

  const hoja = page.getByRole('dialog', { name: `Hoja de ${pj.nombre}` });
  await page.locator('[data-ficha="ficha-1"]').dblclick();
  await expect(hoja).toBeVisible();
  await hoja.getByRole('button', { name: /^Cerrar/ }).click();
  await expect(hoja).toHaveCount(0);

  // Un clic en el retrato de la barra de mano, con su ficha elegida
  await page.locator('[data-ficha="ficha-1"]').click();
  await page.getByRole('button', { name: `Abrir la hoja de ${pj.nombre}` }).click();
  await hoja.getByRole('tab', { name: 'Tiradas' }).click();
  await expect(hoja.locator('.hm-habs:not(.hm-herr) .hm-hab')).toHaveCount(18);

  // Quieta: la animación de salida la mueve un momento
  const sitio = async () => {
    await hoja.evaluate((x) => Promise.all(x.getAnimations().map((a) => a.finished)));
    return hoja.boundingBox();
  };
  const antes = await sitio();
  await hoja.locator('.hm-cab').dblclick({ position: { x: 300, y: 20 } });
  const bloque = page.locator('.hm-bloque');
  await expect(bloque).toBeVisible();
  await expect(page.locator('.hm-ventana')).toBeHidden();
  await bloque.dblclick();
  await expect(hoja).toBeVisible();
  expect(await sitio()).toEqual(antes);
  await expect(hoja.getByRole('tab', { name: 'Tiradas' })).toHaveAttribute('aria-selected', 'true');

  // Con el teclado, el foco sigue a la hoja: Intro la reduce y otra vez la abre
  await hoja.getByRole('button', { name: /^Minimizar/ }).focus();
  await page.keyboard.press('Enter');
  await expect(bloque).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(hoja).toBeFocused();

  await hoja.getByRole('radio', { name: 'Ventaja', exact: true }).click();
  await hoja.getByRole('button', { name: /^Salvación de Carisma/ }).click();
  await expect(hoja.getByRole('radio', { name: 'Normal' })).toBeChecked();
  await page.getByRole('button', { name: 'Abrir el registro de partida' }).click();
  const tarjeta = page.getByRole('complementary', { name: 'Registro de partida' }).locator('article').filter({ hasText: 'Salvación de Carisma' });
  await expect(tarjeta).toContainText(/ventaja/i);
  await expect(tarjeta).toContainText('Tirada por el Máster');

  // Un rasgo nuevo desde el registro: el formulario es largo y se desplaza hasta «Añadir»
  const registro = page.getByRole('complementary', { name: 'Registro de partida' });
  await registro.getByRole('tab', { name: 'Rasgos' }).click();
  await registro.getByRole('button', { name: 'Añadir un rasgo' }).click();
  await registro.getByPlaceholder(/Visión en la oscuridad/).fill('Rasgo de prueba');
  await registro.getByRole('button', { name: 'Añadir', exact: true }).click();
  await expect(registro.getByText('Rasgo de prueba').first()).toBeVisible();
  expect(await page.locator('.lienzo').evaluate((x) => x.scrollTop), 'la página entera no se corre').toBe(0);

  // Tras pulsar un botón de la hoja, Escape la cierra
  await hoja.getByRole('radio', { name: 'Normal' }).click();
  await page.keyboard.press('Escape');
  await expect(hoja).toHaveCount(0);
});
