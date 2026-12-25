// Si la imagen del mapa no carga (un corte de red, un archivo borrado), el tablero sigue con sus fichas y se puede reintentar.
//   npx playwright test e2e/mesa-mapa-caido.e2e.ts

import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

test('sin la imagen del mapa el tablero sigue, y «Reintentar» la trae', async ({ page }) => {
  const c = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as { estado: Record<string, unknown> & { personajes: { id: string }[] } };
  const e = c.estado;
  e.documentos = [{ id: 'mapa-1', titulo: 'Prado', texto: '', compartido: 'todos', imagenUrl: 'http://mapas.test/prado.png', recurso: { tipo: 'mapa', ancho: 1400, alto: 980, pxCasilla: 70 }, creado: 1, actualizado: 1 }];
  e.escenas = [{ id: 'esc-prado', nombre: 'Prado del castillo', visible: true, mapaId: 'mapa-1', creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc-prado' };
  e.fichas = [{ id: 'ficha-1', escenaId: 'esc-prado', actorId: e.personajes[0].id, x: 6, y: 4, creada: 1, actualizada: 1 }];
  let hayRed = false;
  await page.route('http://mapas.test/**', (r) => (hayRed ? r.fulfill({ contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: PIXEL }) : r.abort()));

  await page.goto('/');
  const elegir = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
  await (await elegir).setFiles({ name: 'mapa.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(c)) });
  await expect(page).toHaveURL(/party=/);
  await page.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
  const u = new URL(page.url());
  await page.goto(`${u.pathname}${u.search}#mesa`);
  await page.reload();

  const aviso = page.getByText('No ha cargado la imagen del mapa');
  await expect(aviso).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('[data-ficha="ficha-1"]')).toBeVisible();
  hayRed = true;
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(aviso).toBeHidden();
  await expect(page.locator('[data-ficha="ficha-1"]')).toBeVisible();
});
