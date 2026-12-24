// La tira de herramientas del Máster: cabe entera encima de la barra de mano con cualquier número de filas, abre el botín
// y los pinceles del Máster (con la sombra) y lleva al bestiario desde el pie del cajón de criaturas.
//   npx playwright test e2e/mesa-tira.e2e.ts

import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

test.use({ actionTimeout: 10_000 });

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

function copia(): string {
  const c = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as { estado: Record<string, unknown> & { personajes: Record<string, unknown>[] } };
  const e = c.estado, pj = e.personajes[0];
  // Con el sol puesto, la tira lleva un botón más: el de pintar la sombra
  e.escenas = [{ id: 'esc-prado', nombre: 'Prado del castillo', visible: true, cuadricula: { px: 70 }, sol: true, creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc-prado' };
  e.fichas = [{ id: 'ficha-1', escenaId: 'esc-prado', actorId: pj.id, x: 6, y: 4, creada: 1, actualizada: 1 }];
  return JSON.stringify(c);
}

async function entrar(page: Page) {
  await page.goto('/');
  const elegir = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
  await (await elegir).setFiles({ name: 'tira.json', mimeType: 'application/json', buffer: Buffer.from(copia()) });
  await expect(page).toHaveURL(/party=/);
  await page.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
  const u = new URL(page.url());
  await page.goto(`${u.pathname}${u.search}#mesa`);
  await page.reload();
  await expect(page.locator('[data-ficha="ficha-1"]')).toBeVisible();
}

test('la tira del Máster cabe encima de la barra y abre el botín y la sombra', async ({ page }) => {
  await entrar(page);
  const riel = page.locator('.mesa-riel');
  const cabe = () => riel.evaluate((el) => el.scrollHeight - el.clientHeight);

  const mas = page.getByRole('button', { name: 'Una fila más', exact: true });
  for (let filas = 2; filas <= 5; filas++) {
    expect(await cabe(), `con ${filas} filas en la barra`).toBeLessThanOrEqual(1);
    if (filas < 5) await mas.click();
  }

  await riel.getByRole('button', { name: 'Botín y tiendas', exact: true }).click();
  const cajon = page.getByRole('dialog', { name: 'Botín y tiendas' });
  await expect(cajon).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(cajon).toHaveCount(0);

  // El pie del cajón de criaturas abre las pantallas completas (antes repetidas en «Preparar la partida»)
  await riel.getByRole('button', { name: 'Criaturas', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Criaturas' }).getByRole('button', { name: 'Bestiario ›' })).toBeVisible();
  await page.keyboard.press('Escape');

  // Los cinco pinceles, en un botón: la fila elige uno, el botón lo enseña y Escape lo suelta
  const pinceles = riel.getByRole('button', { name: 'Pinceles del Máster', exact: true });
  await pinceles.click();
  const fila = riel.getByRole('group', { name: 'Pinceles del Máster' });
  await expect(fila.getByRole('button')).toHaveCount(5);
  await fila.getByRole('button', { name: 'Pintar la sombra', exact: true }).click();
  await expect(fila).toHaveCount(0);
  await expect(pinceles).toHaveClass(/\bon\b/);
  await page.keyboard.press('Escape');
  await expect(pinceles).not.toHaveClass(/\bon\b/);
  // La tecla N enciende la niebla sin abrir la fila
  await page.keyboard.press('n');
  await expect(riel.locator('.mn-paleta')).toBeVisible();
  await expect(fila).toHaveCount(0);
});
