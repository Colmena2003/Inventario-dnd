// Auditoría jugable (2026-12-26): una jugadora vuelve a la campaña desde otro navegador (sin su sesión). Antes, como el
// servidor no cuenta los dueños a quien aún no es miembro, todos los personajes le salían «Libre», al pulsar el suyo
// salía «ya lo lleva otro jugador: pídeselo» y no se pedía nada. Ahora se pide, el Máster acepta y ella lo lleva.
//   npx playwright test e2e/otro-navegador.e2e.ts

import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const copiaPrincesas = () => execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' });

test('volver desde otro navegador: se pide el personaje y el Máster lo da', async ({ browser }) => {
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();
  const otra = await (await browser.newContext()).newPage();

  await dm.goto('/');
  const elegir = dm.waitForEvent('filechooser');
  await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
  await (await elegir).setFiles({ name: 'prueba-otro-navegador.json', mimeType: 'application/json', buffer: Buffer.from(copiaPrincesas()) });
  await expect(dm).toHaveURL(/party=/);
  const codigo = new URL(dm.url()).searchParams.get('party')!;
  await dm.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();

  // Blancanieves entra la primera vez y se queda su personaje
  await jug.goto(`/?party=${codigo}`);
  await jug.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
  await jug.getByRole('dialog').getByRole('button', { name: /Blancanieves/ }).click();
  await expect(jug.getByRole('heading', { name: '¿Quién eres?' })).toBeHidden();

  // Desde otro navegador: lo pide (con su nombre) en vez de quedarse en «ya lo lleva otro»
  await otra.goto(`/?party=${codigo}`);
  await otra.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
  await expect(otra.getByRole('heading', { name: '¿Quién eres?' })).toBeVisible();
  await otra.getByPlaceholder('Para que sepan quién eres al pedir un personaje').fill('Blanca del portátil');
  await otra.getByRole('dialog').getByRole('button', { name: /Blancanieves/ }).click();
  await expect(otra.getByText(/se lo has pedido/)).toBeVisible();

  // Al Máster le llega y la acepta
  await expect(dm.getByText(/Blanca del portátil\s*quiere llevar a\s*Blancanieves/)).toBeVisible({ timeout: 30_000 });
  await dm.getByText(/Blanca del portátil\s*quiere llevar a\s*Blancanieves/).locator('xpath=ancestor::*[.//button[normalize-space()="Aceptar"]][1]')
    .getByRole('button', { name: 'Aceptar', exact: true }).click();
  await expect(otra.getByText(/Has pedido llevar a/)).toBeHidden({ timeout: 30_000 });
  await expect(otra.getByText('Jugador', { exact: true }).first()).toBeVisible();
});
