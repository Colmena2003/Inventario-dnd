// El inventario con el teclado: el tabulador llega a los objetos, las flechas pasan de uno a otro, Intro abre la ficha.
//   npx playwright test e2e/inventario-teclado.e2e.ts

import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

test('los objetos se recorren, se abren y sacan su menú con el teclado', async ({ page }) => {
  const copia = execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' });
  await page.goto('/');
  const elegir = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
  await (await elegir).setFiles({ name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(copia) });
  await expect(page).toHaveURL(/party=/);
  await page.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();

  const activo = page.locator('.slot.has:focus');
  for (let i = 0; i < 80 && !(await activo.count()); i++) await page.keyboard.press('Tab');
  await expect(activo).toHaveCount(1);
  const primero = await activo.getAttribute('aria-label');

  let otro = primero;
  for (const f of ['ArrowDown', 'ArrowRight', 'ArrowDown']) { await page.keyboard.press(f); otro = await activo.getAttribute('aria-label'); if (otro !== primero) break; }
  expect(otro).not.toBe(primero);

  await page.keyboard.press('Enter');
  const ficha = page.getByRole('dialog');
  await expect(ficha).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(ficha).toBeHidden();
  // El foco vuelve al objeto, y la tecla de menú abre el suyo
  await expect(activo).toHaveAttribute('aria-label', otro!);
  await page.keyboard.press('Shift+F10');
  await expect(page.getByRole('menu')).toBeVisible();
});
