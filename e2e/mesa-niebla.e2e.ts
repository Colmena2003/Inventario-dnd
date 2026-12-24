// M-5 (docs/archivo/PC1-MESA.md, diseno/Niebla.dc.html): la niebla manual con dos navegadores, el Máster y una
// jugadora, contra el Supabase de mentira de este PC (sin nube). El Máster tapa todo: la jugadora deja de ver al lobo
// (su propia ficha la sigue viendo); el Máster mira como jugador y tampoco lo ve; destapa un rectángulo alrededor del
// lobo y la jugadora lo ve otra vez. Cómo se pinta la niebla en el lienzo (translúcida u opaca) se mira a mano.
//   npx playwright test e2e/mesa-niebla.e2e.ts

import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

interface Copia { estado: { personajes: { id: string; nombre: string }[]; [k: string]: unknown } }

function copiaConFichas(): string {
  const copia = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as Copia;
  const e = copia.estado;
  const blanca = e.personajes.find((p) => /Blancanieves/.test(p.nombre))!.id;
  e.escenas = [{ id: 'esc-cueva', nombre: 'Cueva', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc-cueva' };
  e.bestiario = [...((e.bestiario as unknown[]) ?? []), { id: 'c-lobo', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', ca: 13, pv: 11, habilidades: [], botin: [], creada: 1, actualizada: 1 }];
  e.instancias = [{ id: 'lobo-1', criaturaId: 'c-lobo', nombre: 'Lobo 1', numero: 1, pvActual: 11, pvMax: 11, condiciones: [], creada: 1 }];
  const f = (id: string, actorId: string, x: number, y: number) => ({ id, escenaId: 'esc-cueva', actorId, x, y, creada: 1, actualizada: 1 });
  e.fichas = [f('ficha-blanca', blanca, 20, 12), f('ficha-lobo', 'lobo-1', 26, 14)];
  return JSON.stringify(copia);
}

test('la niebla tapa al jugador lo de debajo y se destapa a trozos', async ({ browser }) => {
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();
  dm.on('dialog', (d) => { void d.accept(); });

  await test.step('el Máster abre la campaña y la jugadora entra con el código', async () => {
    await dm.goto('/');
    const elegir = dm.waitForEvent('filechooser');
    await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-niebla.json', mimeType: 'application/json', buffer: Buffer.from(copiaConFichas()) });
    await expect(dm).toHaveURL(/party=/);
    const codigo = new URL(dm.url()).searchParams.get('party')!;
    await dm.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
    await dm.reload();
    await jug.goto(`/?party=${codigo}`);
    await jug.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
    await jug.getByRole('dialog').getByRole('button', { name: /Blancanieves/ }).click();
    await expect(jug.getByRole('heading', { name: '¿Quién eres?' })).toBeHidden();
    for (const p of [dm, jug]) {
      const u = new URL(p.url());
      await p.goto(`${u.pathname}${u.search}#mesa`);
      await expect(p.locator('.mesa-tv-lienzo')).toHaveAttribute('data-escena', 'esc-cueva');
    }
  });

  const loboJug = jug.locator('.mf:not(.fantasma)[data-ficha="ficha-lobo"]');
  const loboDm = dm.locator('.mf:not(.fantasma)[data-ficha="ficha-lobo"]');
  const blancaJug = jug.locator('.mf:not(.fantasma)[data-ficha="ficha-blanca"]');

  await test.step('sin niebla, la jugadora ve al lobo', async () => {
    await expect(loboJug).toBeVisible();
    await expect(blancaJug).toBeVisible();
  });

  await test.step('el Máster tapa todo: la jugadora deja de ver al lobo, pero no su ficha', async () => {
    await dm.getByRole('button', { name: 'Pinceles del Máster' }).click();
    await dm.getByRole('button', { name: 'Niebla', exact: true }).click();
    await dm.getByRole('button', { name: 'Tapar todo', exact: true }).click();
    await dm.getByRole('alertdialog').getByRole('button', { name: 'Tapar todo', exact: true }).click();
    await expect(loboJug).toHaveCount(0);
    await expect(blancaJug).toBeVisible();
    await expect(loboDm).toBeVisible();
  });

  await test.step('mirando como jugador, el Máster tampoco lo ve', async () => {
    const como = dm.locator('.mn-paleta').getByRole('button', { name: 'Ver como jugador' });
    await como.click();
    await expect(loboDm).toHaveCount(0);
    await como.click();
    await expect(loboDm).toBeVisible();
  });

  await test.step('destapa un rectángulo alrededor del lobo y la jugadora lo ve', async () => {
    await dm.getByRole('radio', { name: 'Destapar', exact: true }).click();
    await dm.getByRole('radio', { name: 'Rectángulo' }).click();
    const c = (await loboDm.boundingBox())!;
    await dm.mouse.move(c.x - c.width, c.y - c.height);
    await dm.mouse.down();
    await dm.mouse.move(c.x + c.width * 2, c.y + c.height * 2, { steps: 6 });
    await expect(dm.locator('.mn-niebla rect')).toHaveCount(1);
    await dm.mouse.up();
    await expect(loboJug).toBeVisible();
  });
});
