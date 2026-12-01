// M-2 (docs/hoja-de-ruta/PC1-MESA.md): las fichas en el mapa con dos navegadores, el Máster y una jugadora, contra el
// Supabase de mentira de este PC (sin nube). La escena del grupo lleva cuatro fichas: la de la jugadora, la de otra
// princesa, un lobo a la vista y otro escondido, que a ella no le llega ni por la red. La jugadora mueve la suya (el
// Máster lo ve), no puede coger la de otra y, con el movimiento parado por el Máster, tampoco la suya.
//   npx playwright test e2e/mesa-fichas.e2e.ts

import { expect, test, type Locator, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const SB = 'http://127.0.0.1:54329';
const LOBO_ESCONDIDO = 'ficha-lobo-escondido';

interface Copia { estado: { personajes: { id: string; nombre: string }[]; [k: string]: unknown } }

function copiaConFichas(): string {
  const copia = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as Copia;
  const pjs = copia.estado.personajes;
  const blanca = pjs.find((p) => /Blancanieves/.test(p.nombre))!.id;
  const otra = pjs.find((p) => p.id !== blanca)!.id;
  const e = copia.estado;
  e.escenas = [{ id: 'esc-prado', nombre: 'Prado del castillo', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc-prado' };
  e.bestiario = [...((e.bestiario as unknown[]) ?? []), { id: 'c-lobo', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', ca: 13, pv: 11, habilidades: [], botin: [], creada: 1, actualizada: 1 }];
  e.instancias = [
    { id: 'lobo-1', criaturaId: 'c-lobo', nombre: 'Lobo 1', numero: 1, pvActual: 11, pvMax: 11, condiciones: [], creada: 1 },
    { id: 'lobo-2', criaturaId: 'c-lobo', nombre: 'Lobo 2', numero: 2, pvActual: 11, pvMax: 11, condiciones: [], creada: 1 },
  ];
  const f = (id: string, actorId: string, x: number, y: number, extra = {}) => ({ id, escenaId: 'esc-prado', actorId, x, y, creada: 1, actualizada: 1, ...extra });
  e.fichas = [f('ficha-blanca', blanca, 4, 4), f('ficha-otra', otra, 5, 4), f('ficha-lobo', 'lobo-1', 9, 6), f(LOBO_ESCONDIDO, 'lobo-2', 11, 6, { oculta: true })];
  return JSON.stringify(copia);
}

function espiarRed(page: Page): string[] {
  const textos: string[] = [];
  page.on('response', async (r) => {
    if (!r.url().startsWith(SB)) return;
    try { textos.push(await r.text()); } catch { /* sin cuerpo */ }
  });
  page.on('websocket', (ws) => ws.on('framereceived', (f) => {
    textos.push(typeof f.payload === 'string' ? f.payload : f.payload.toString('utf8'));
  }));
  return textos;
}

/** Arrastra una ficha con el ratón `dx`, `dy` píxeles de pantalla. */
async function arrastrar(p: Page, ficha: Locator, dx: number, dy: number) {
  const c = (await ficha.boundingBox())!;
  const x = c.x + c.width / 2, y = c.y + c.height / 2;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 });
  await p.mouse.move(x + dx, y + dy, { steps: 4 });
  await p.mouse.up();
}

const izquierda = (l: Locator) => l.evaluate((el) => (el as HTMLElement).style.left);
const arriba = (l: Locator) => l.evaluate((el) => (el as HTMLElement).style.top);

test('las fichas: lo escondido no llega, cada jugadora mueve la suya y el Máster para el movimiento', async ({ browser }) => {
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();
  const red = espiarRed(jug);

  await test.step('el Máster abre la campaña y la jugadora entra con el código', async () => {
    await dm.goto('/');
    const elegir = dm.waitForEvent('filechooser');
    await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-fichas.json', mimeType: 'application/json', buffer: Buffer.from(copiaConFichas()) });
    await expect(dm).toHaveURL(/party=/);
    const codigo = new URL(dm.url()).searchParams.get('party')!;
    await dm.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
    await dm.reload();
    await expect(dm.getByRole('heading', { name: '¿Quién eres?' })).toBeHidden();

    await jug.goto(`/?party=${codigo}`);
    await jug.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
    await jug.getByRole('dialog').getByRole('button', { name: /Blancanieves/ }).click();
    await expect(jug.getByRole('heading', { name: '¿Quién eres?' })).toBeHidden();
    for (const p of [dm, jug]) {
      const u = new URL(p.url());
      await p.goto(`${u.pathname}${u.search}#mesa`);
      await expect(p.locator('.mesa-tv-lienzo')).toHaveAttribute('data-escena', 'esc-prado');
    }
  });

  await test.step('el Máster ve las cuatro; la jugadora, tres, y el lobo escondido ni le llega', async () => {
    await expect(dm.locator('[data-ficha]')).toHaveCount(4);
    await expect(jug.locator('[data-ficha]')).toHaveCount(3);
    expect(red.join('\n')).toContain('ficha-lobo');
    expect(red.join('\n')).not.toContain(LOBO_ESCONDIDO);
  });

  await test.step('la jugadora mueve la suya y el Máster lo ve', async () => {
    const antes = await izquierda(dm.locator('[data-ficha="ficha-blanca"]'));
    const suya = jug.locator('[data-ficha="ficha-blanca"]');
    const caja = (await suya.boundingBox())!;
    await arrastrar(jug, suya, caja.width * 2, 0);
    await expect.poll(() => izquierda(dm.locator('[data-ficha="ficha-blanca"]'))).not.toBe(antes);
  });

  await test.step('no puede coger la de otra princesa', async () => {
    const otra = jug.locator('[data-ficha="ficha-otra"]');
    const antes = await arriba(otra);
    const caja = (await otra.boundingBox())!;
    await arrastrar(jug, otra, 0, caja.height * 2);
    await jug.waitForTimeout(800);
    expect(await arriba(otra)).toBe(antes);
    expect(await arriba(dm.locator('[data-ficha="ficha-otra"]'))).toBe(antes);
  });

  await test.step('con el movimiento parado por el Máster, tampoco mueve la suya', async () => {
    await dm.getByRole('button', { name: 'Ajustes del mapa' }).click();
    await dm.getByRole('menuitemcheckbox', { name: 'Parar el movimiento' }).click();
    await dm.keyboard.press('Escape');
    await expect(jug.locator('.mesa-tv-pausa')).toBeVisible();
    const suya = jug.locator('[data-ficha="ficha-blanca"]');
    const antes = await arriba(suya);
    const caja = (await suya.boundingBox())!;
    await arrastrar(jug, suya, 0, caja.height * 2);
    await jug.waitForTimeout(800);
    expect(await arriba(suya)).toBe(antes);
    expect(await arriba(dm.locator('[data-ficha="ficha-blanca"]'))).toBe(antes);
  });
});
