// Figuras de color (B7, domain/figuras.ts, mesa/FigurasMesa.tsx), contra el Supabase de mentira de este PC (sin nube):
// el Máster dibuja un rectángulo de color sobre el mapa, la figura sale en su lista, sigue ahí al recargar (se guarda en
// la escena), Ctrl+Z la quita y Ctrl+Y la devuelve, y «Borrar» la quita. Cómo se pinta en el lienzo se mira a mano.
//   npx playwright test e2e/mesa-figuras.e2e.ts

import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

interface Copia { estado: { personajes: { id: string; nombre: string }[]; [k: string]: unknown } }

function copiaConEscena(): string {
  const copia = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as Copia;
  const e = copia.estado;
  const blanca = e.personajes.find((p) => /Blancanieves/.test(p.nombre))!.id;
  e.escenas = [{ id: 'esc-lago', nombre: 'Lago', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc-lago' };
  e.fichas = [{ id: 'ficha-blanca', escenaId: 'esc-lago', actorId: blanca, x: 20, y: 12, creada: 1, actualizada: 1 }];
  return JSON.stringify(copia);
}

test('figuras de color: dibujar, guardar, deshacer y borrar', async ({ browser }) => {
  const dm = await (await browser.newContext()).newPage();
  dm.on('dialog', (d) => { void d.accept(); });

  await test.step('el Máster abre la campaña en la Mesa', async () => {
    await dm.goto('/');
    const elegir = dm.waitForEvent('filechooser');
    await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-figuras.json', mimeType: 'application/json', buffer: Buffer.from(copiaConEscena()) });
    await expect(dm).toHaveURL(/party=/);
    await dm.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
    const u = new URL(dm.url());
    await dm.goto(`${u.pathname}${u.search}#mesa`);
    await expect(dm.locator('.mesa-tv-lienzo')).toHaveAttribute('data-escena', 'esc-lago');
  });

  const lista = dm.getByRole('list', { name: 'Figuras de la escena' }).getByRole('listitem');

  await test.step('dibuja un rectángulo azul y sale en la lista', async () => {
    await dm.getByRole('button', { name: 'Pinceles del Máster' }).click();
    await dm.getByRole('button', { name: 'Figuras', exact: true }).click();
    await dm.getByRole('radio', { name: 'Rectángulo' }).click();
    await dm.getByRole('radio', { name: '#3d7fb8' }).click();
    const c = (await dm.locator('.mf:not(.fantasma)[data-ficha="ficha-blanca"]').boundingBox())!;
    await dm.mouse.move(c.x - c.width * 2, c.y - c.height * 2);
    await dm.mouse.down();
    await dm.mouse.move(c.x + c.width * 3, c.y + c.height * 3, { steps: 6 });
    await dm.mouse.up();
    await expect(lista).toHaveCount(1);
    await dm.screenshot({ path: 'test-results/figuras.png' });
  });

  await test.step('Ctrl+Z la quita y Ctrl+Y la devuelve', async () => {
    await dm.keyboard.press('Control+z');
    await expect(lista).toHaveCount(0);
    await dm.keyboard.press('Control+y');
    await expect(lista).toHaveCount(1);
  });

  await test.step('se guarda en la escena: sigue al recargar', async () => {
    await dm.reload();
    await expect(dm.locator('.mesa-tv-lienzo')).toHaveAttribute('data-escena', 'esc-lago');
    await dm.getByRole('button', { name: 'Pinceles del Máster' }).click();
    await dm.getByRole('button', { name: 'Figuras', exact: true }).click();
    await expect(lista).toHaveCount(1);
  });

  await test.step('«Borrar» la quita', async () => {
    await lista.first().getByRole('button', { name: /^Borrar/ }).click();
    await expect(lista).toHaveCount(0);
  });
});
