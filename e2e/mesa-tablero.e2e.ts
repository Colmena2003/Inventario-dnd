// B1 (docs/hoja-de-ruta/PC1-MESA.md, M-1b y M-1e): el tablero con dos navegadores a la vez, el Máster y una jugadora,
// contra el Supabase de mentira de este PC (sin nube). La campaña de princesas lleva dos escenas: una a la vista, que es
// la del grupo, y una preparada, que a la jugadora no le llega ni por la red. Comprueba también que el ping y la
// cámara del Máster viajan por el canal efímero (y que el puntero ya no).
//   npx playwright test e2e/mesa-tablero.e2e.ts

import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

/** En Windows, npx es un .cmd: hay que lanzarlo con la consola. */
const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

const SB = 'http://127.0.0.1:54329';
const ESCENA_SECRETA = 'ESCENA-PREPARADA-SECRETA';

/** La copia de princesas con dos escenas: «Prado del castillo» (la del grupo, casillas de 50 px) y la preparada. */
function copiaConEscenas(): string {
  const copia = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' }));
  copia.estado.escenas = [
    { id: 'esc-prado', nombre: 'Prado del castillo', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 },
    { id: 'esc-secreta', nombre: ESCENA_SECRETA, carpeta: 'Capítulo 2', creada: 1, actualizada: 1 },
  ];
  copia.estado.mesa = { activa: 'esc-prado' };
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

const lienzoDe = (p: Page) => p.locator('.mesa-tv-lienzo');

test('el tablero: escena del grupo, la preparada no llega y pings y cámara viajan', async ({ browser }) => {
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();
  const red = espiarRed(jug);

  await test.step('el Máster abre la campaña y la jugadora entra con el código', async () => {
    await dm.goto('/');
    const elegir = dm.waitForEvent('filechooser');
    await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-tablero.json', mimeType: 'application/json', buffer: Buffer.from(copiaConEscenas()) });
    await expect(dm).toHaveURL(/party=/);
    const codigo = new URL(dm.url()).searchParams.get('party')!;
    await dm.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
    await dm.reload();
    await expect(dm.getByRole('heading', { name: '¿Quién eres?' })).toBeHidden();

    await jug.goto(`/?party=${codigo}`);
    await jug.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
    await jug.getByRole('dialog').getByRole('button', { name: /Blancanieves/ }).click();
    await expect(jug.getByRole('heading', { name: '¿Quién eres?' })).toBeHidden();
  });

  await test.step('los dos ven la escena del grupo, con su cuadrícula', async () => {
    for (const p of [dm, jug]) {
      const u = new URL(p.url());
      await p.goto(`${u.pathname}${u.search}#mesa`);
      await expect(lienzoDe(p)).toHaveAttribute('data-escena', 'esc-prado');
      await expect(lienzoDe(p)).toHaveAttribute('data-casilla', '50');
      await expect(lienzoDe(p).locator('canvas')).toBeVisible();
    }
  });

  await test.step('al abrir la Mesa, el Máster crea la escena principal (campaña de antes) y le llega a la jugadora', async () => {
    await expect.poll(() => red.join('\n')).toContain('Escena principal');
    // La jugadora sigue en la escena del grupo: la principal es solo adonde vuelve si la retiran
    await expect(lienzoDe(jug)).toHaveAttribute('data-escena', 'esc-prado');
  });

  await test.step('la escena preparada no le llega a la jugadora', async () => {
    expect(red.join('\n')).toContain('Prado del castillo');
    expect(red.join('\n')).not.toContain(ESCENA_SECRETA);
  });

  await test.step('el ping del Máster le llega por el canal efímero y el puntero ya no viaja', async () => {
    const caja = (await lienzoDe(dm).boundingBox())!;
    const cx = caja.x + caja.width / 2, cy = caja.y + caja.height / 2;
    await dm.mouse.move(cx, cy);
    await dm.mouse.move(cx + 40, cy + 30, { steps: 5 });
    await dm.keyboard.down('Alt');
    await dm.mouse.click(cx, cy);
    await dm.keyboard.up('Alt');
    await expect.poll(() => red.join('\n')).toContain('"tipo":"ping"');
    // Los punteros de los demás se quitaron (2026-12-01): mover el ratón no manda nada
    expect(red.join('\n')).not.toContain('"tipo":"puntero"');
  });

  await test.step('«Seguid mi cámara» manda la vista del Máster', async () => {
    await dm.getByRole('button', { name: 'Ajustes del mapa' }).click();
    await dm.getByRole('menuitemcheckbox', { name: 'Seguid mi cámara' }).click();
    await dm.keyboard.press('Escape');
    const caja = (await lienzoDe(dm).boundingBox())!;
    await dm.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2);
    await dm.mouse.wheel(0, -300);
    await expect.poll(() => red.join('\n')).toContain('"tipo":"camara"');
  });
});
