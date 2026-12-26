// M-7 (docs/archivo/PC1-MESA.md, diseno/Vision.dc.html): muros, puertas, visión y luz con dos navegadores, el
// Máster y una jugadora, contra el Supabase de mentira de este PC (sin nube, con el SQL 24 de las puertas). Un muro con
// una puerta separa a Blancanieves del lobo: la jugadora no puede cruzarlo; con la visión encendida deja de ver al lobo
// hasta que abre la puerta (ella misma); de noche lo pierde otra vez hasta que el Máster pone una luz junto a él. El
// Máster dibuja un muro con la herramienta. Cómo se pinta la oscuridad en el lienzo se mira a mano (y en la captura).
//   npx playwright test e2e/mesa-vision.e2e.ts

import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

interface Copia { estado: { personajes: { id: string; nombre: string }[]; [k: string]: unknown } }

function copiaConMuros(): string {
  const copia = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as Copia;
  const e = copia.estado;
  const blanca = e.personajes.find((p) => /Blancanieves/.test(p.nombre))!.id;
  // Un muro en x = 23 con una puerta de y = 13 a y = 16 (la línea de las dos fichas pasa por ella)
  const muros = [
    { id: 'm-arriba', p: [23, 0, 23, 13] },
    { id: 'p-cueva', p: [23, 13, 23, 16], puerta: 'puerta' },
    { id: 'm-abajo', p: [23, 16, 23, 30] },
  ];
  e.escenas = [{ id: 'esc-cueva', nombre: 'Cueva', visible: true, cuadricula: { px: 50 }, muros, creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc-cueva' };
  e.bestiario = [...((e.bestiario as unknown[]) ?? []), { id: 'c-lobo', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', ca: 13, pv: 11, habilidades: [], botin: [], creada: 1, actualizada: 1 }];
  e.instancias = [{ id: 'lobo-1', criaturaId: 'c-lobo', nombre: 'Lobo 1', numero: 1, pvActual: 11, pvMax: 11, condiciones: [], creada: 1 }];
  const f = (id: string, actorId: string, x: number, y: number) => ({ id, escenaId: 'esc-cueva', actorId, x, y, creada: 1, actualizada: 1 });
  e.fichas = [f('ficha-blanca', blanca, 20, 14), f('ficha-lobo', 'lobo-1', 26, 14)];
  return JSON.stringify(copia);
}

test('muros, puertas, visión y luz: lo que ve y por dónde pasa la jugadora', async ({ browser }) => {
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();
  dm.on('dialog', (d) => { void d.accept(); });

  await test.step('el Máster abre la campaña y la jugadora entra con el código', async () => {
    await dm.goto('/');
    const elegir = dm.waitForEvent('filechooser');
    await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-vision.json', mimeType: 'application/json', buffer: Buffer.from(copiaConMuros()) });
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
  const puertaJug = jug.locator('.mm-puerta[data-puerta="p-cueva"]');

  await test.step('sin la visión encendida se ve todo, pero el muro (y la puerta cerrada) paran a la jugadora', async () => {
    await expect(loboJug).toBeVisible();
    await expect(puertaJug).toHaveAttribute('aria-label', 'Abrir la puerta');
    const antes = (await blancaJug.boundingBox())!;
    const x = antes.x + antes.width / 2, y = antes.y + antes.height / 2;
    await jug.mouse.move(x, y);
    await jug.mouse.down();
    await jug.mouse.move(x + antes.width * 4, y, { steps: 8 });
    await expect(jug.locator('.mt-etq').filter({ hasText: 'hay un muro en medio' })).toBeVisible();
    await jug.mouse.up();
    await expect(jug.getByText('Hay un muro en medio').first()).toBeVisible();
    const despues = (await blancaJug.boundingBox())!;
    expect(Math.round(despues.x)).toBe(Math.round(antes.x));
  });

  await test.step('el Máster enciende la visión: la jugadora deja de ver al lobo (el Máster no)', async () => {
    await dm.getByRole('button', { name: 'Vista del mapa' }).click();
    // D-1: el interruptor pide antes la luz; la visión se enciende al elegirla
    await dm.getByRole('switch', { name: /Cada jugador ve lo que ven sus fichas/ }).click();
    await expect(loboJug).toBeVisible();
    await dm.getByRole('group', { name: 'Encender con esta luz' }).getByRole('button', { name: /^Luz del día/ }).click();
    await expect(loboJug).toHaveCount(0);
    await expect(blancaJug).toBeVisible();
    await expect(loboDm).toBeVisible();
  });

  await test.step('la jugadora abre la puerta y lo ve por el hueco', async () => {
    await puertaJug.click();
    await expect(puertaJug).toHaveAttribute('aria-label', 'Cerrar la puerta');
    await expect(loboJug).toBeVisible();
    await expect(dm.locator('.mm-puerta[data-puerta="p-cueva"]')).toHaveAttribute('aria-label', 'Cerrar la puerta');
  });

  await test.step('de noche lo pierde; el Máster pone una luz junto al lobo y lo vuelve a ver', async () => {
    await dm.getByRole('radio', { name: /^Oscuridad/ }).click();
    await expect(loboJug).toHaveCount(0);
    await dm.keyboard.press('Escape');
    await dm.getByRole('button', { name: 'Pinceles del Máster' }).click();
    await dm.getByRole('button', { name: 'Muros y luces', exact: true }).click();
    await dm.getByRole('radio', { name: 'Luces', exact: true }).click();
    const c = (await loboDm.boundingBox())!;
    await dm.mouse.click(c.x + c.width / 2, c.y + c.height + 4);
    await expect(dm.locator('.mm-luz')).toHaveCount(1);
    // Otro clic en ella abre sus ajustes
    await dm.mouse.click(c.x + c.width / 2, c.y + c.height + 4);
    await expect(dm.locator('.mm-panel-luz')).toBeVisible();
    await expect(loboJug).toBeVisible();
    await jug.screenshot({ path: 'fuentes/capturas/vision-jugadora.png' });
    await dm.screenshot({ path: 'fuentes/capturas/vision-master.png' });
  });

  await test.step('el Máster dibuja un muro con la herramienta', async () => {
    await dm.keyboard.press('Escape');
    await dm.getByRole('radio', { name: 'Muros', exact: true }).click();
    await dm.getByRole('radio', { name: /^Muro:/ }).click();
    const antes = await dm.locator('.mm-muros line').count();
    const c = (await loboDm.boundingBox())!;
    await dm.mouse.click(c.x + c.width * 3, c.y - c.height * 2);
    await dm.mouse.click(c.x + c.width * 3, c.y + c.height * 3);
    await dm.keyboard.press('Escape');
    await expect(dm.locator('.mm-muros line')).toHaveCount(antes + 1);
  });
});
