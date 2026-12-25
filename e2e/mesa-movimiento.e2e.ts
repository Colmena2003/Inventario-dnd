// M-3 (docs/archivo/PC1-MESA.md, diseno/Movimiento.dc.html): mover y medir con dos navegadores, el Máster y una
// jugadora, contra el Supabase de mentira de este PC (sin nube). La jugadora arrastra su ficha con un punto intermedio:
// ve la ruta y su coste, y el Máster ve su fantasma mientras arrastra. Luego mide con la regla (M) y el Máster ve la
// medida. Lo de combate (lo que queda, el aviso de ataque de oportunidad, las acciones comunes) no entra aquí: una copia
// nunca trae el combate en marcha (copia.ts) y aún no hay botón para empezarlo (M-4); lo prueban movimiento.test.ts y a mano.
//   npx playwright test e2e/mesa-movimiento.e2e.ts

import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

interface Copia { estado: { personajes: { id: string; nombre: string }[]; [k: string]: unknown } }

function copiaConFichas(): string {
  const copia = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as Copia;
  const e = copia.estado;
  const blanca = e.personajes.find((p) => /Blancanieves/.test(p.nombre))!.id;
  e.escenas = [{ id: 'esc-prado', nombre: 'Prado del castillo', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc-prado' };
  e.bestiario = [...((e.bestiario as unknown[]) ?? []), { id: 'c-lobo', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', ca: 13, pv: 11, habilidades: [
    { id: 'h-mordisco', tipo: 'accion', nombre: 'Mordisco', descripcion: 'Melee Weapon Attack: +4 to hit, reach 5 ft., one target.' },
  ], botin: [], creada: 1, actualizada: 1 }];
  e.instancias = [{ id: 'lobo-1', criaturaId: 'c-lobo', nombre: 'Lobo 1', numero: 1, pvActual: 11, pvMax: 11, condiciones: [], creada: 1 }];
  const f = (id: string, actorId: string, x: number, y: number) => ({ id, escenaId: 'esc-prado', actorId, x, y, creada: 1, actualizada: 1 });
  e.fichas = [f('ficha-blanca', blanca, 8, 6), f('ficha-lobo', 'lobo-1', 9, 6)];
  return JSON.stringify(copia);
}

test('mover con la ruta y medir: el coste, el punto intermedio, el fantasma y la regla para los demás', async ({ browser }) => {
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();

  await test.step('el Máster abre la campaña y la jugadora entra con el código', async () => {
    await dm.goto('/');
    const elegir = dm.waitForEvent('filechooser');
    await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-movimiento.json', mimeType: 'application/json', buffer: Buffer.from(copiaConFichas()) });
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
      await expect(p.locator('.mesa-tv-lienzo')).toHaveAttribute('data-escena', 'esc-prado');
    }
  });

  const suya = jug.locator('.mf:not(.fantasma)[data-ficha="ficha-blanca"]');
  let lado = 0;
  await test.step('la ficha de la jugadora está en el mapa', async () => {
    await expect(suya).toBeVisible();
    lado = (await suya.boundingBox())!.width;
  });

  await test.step('arrastrando: ruta, coste, punto intermedio y el fantasma para el Máster', async () => {
    const c = (await suya.boundingBox())!;
    const x = c.x + c.width / 2, y = c.y + c.height / 2;
    const antes = await suya.evaluate((el) => (el as HTMLElement).style.left);
    await jug.mouse.move(x, y);
    await jug.mouse.down();
    await jug.mouse.move(x - lado * 1.5, y, { steps: 5 });
    await jug.mouse.move(x - lado * 2, y, { steps: 5 });
    await expect(jug.locator('.mt-etq').first()).toHaveText('10 pies');
    await jug.keyboard.press('p');
    await expect(jug.locator('.mt-intermedio')).toHaveCount(1);
    await jug.mouse.move(x - lado * 2, y + lado * 2, { steps: 6 });
    await expect(jug.locator('.mt-etq').first()).toHaveText('20 pies');
    await expect(dm.locator('.mf.fantasma[data-ficha="ficha-blanca"]').first()).toBeVisible();
    await jug.mouse.up();
    await expect(jug.locator('.mt-etq')).toHaveCount(0);
    await expect(dm.locator('.mf.fantasma[data-ficha="ficha-blanca"]')).toHaveCount(0, { timeout: 5000 });
    await expect.poll(() => dm.locator('[data-ficha="ficha-blanca"]').first().evaluate((el) => (el as HTMLElement).style.left)).not.toBe(antes);
  });

  await test.step('la regla: la jugadora mide y el Máster ve la medida con su nombre', async () => {
    await jug.keyboard.press('m');
    const lienzo = (await jug.locator('.mt-captura').boundingBox())!;
    const x = lienzo.x + lado / 2, y = lienzo.y + lado / 2;
    await jug.mouse.move(x, y);
    await jug.mouse.down();
    await jug.mouse.move(x + lado * 4, y, { steps: 6 });
    await expect(jug.locator('.mt-etq.azul')).toContainText('20 pies');
    await expect(dm.locator('.mt-etq.azul')).toContainText('20 pies');
    // Clic derecho a media medida: fija el tramo y se sigue midiendo hacia otro lado, sumando
    await jug.mouse.down({ button: 'right' });
    await jug.mouse.up({ button: 'right' });
    await jug.mouse.move(x + lado * 4, y + lado * 2, { steps: 6 });
    await expect(jug.locator('.mt-etq.azul')).toContainText('30 pies');
    await jug.keyboard.press('Backspace');
    await expect(jug.locator('.mt-etq.azul')).not.toContainText('30 pies');
    await jug.mouse.up();
    await expect(dm.locator('.mt-etq.azul')).toHaveCount(0, { timeout: 5000 });
  });

  await test.step('medir con un cono: se ilumina quien queda dentro, el Máster lo ve y al soltar se borra', async () => {
    // Medir sigue encendido: su fila de formas está al lado del botón
    await jug.locator('.mn-paleta').getByRole('radio', { name: 'Cono' }).click();
    // Blancanieves se movió antes: el lobo le queda a 3 casillas a un lado y 2 hacia arriba. Se apunta una casilla más
    // allá (4 y 3, 20 pies con las diagonales de 5): un cono de 15 se quedaría justo antes del centro del lobo
    const c = (await suya.boundingBox())!, l = (await jug.locator('.mf[data-ficha="ficha-lobo"]').boundingBox())!;
    const x = c.x + c.width / 2, y = c.y + c.height / 2;
    const lx = l.x + l.width / 2, ly = l.y + l.height / 2;
    await jug.mouse.move(x, y);
    await jug.mouse.down();
    await jug.mouse.move(lx + Math.sign(lx - x) * lado, ly + Math.sign(ly - y) * lado, { steps: 6 });
    await expect(jug.locator('.mt-etq.azul')).toHaveText('Cono de 20 pies');
    // El lobo queda dentro; Blancanieves, de donde sale, no
    await expect(jug.locator('.mf.en-area[data-ficha="ficha-lobo"]')).toBeVisible();
    await expect(jug.locator('.mf.en-area[data-ficha="ficha-blanca"]')).toHaveCount(0);
    await expect(dm.locator('.area-plantilla')).toHaveCount(1);
    await expect(dm.locator('.mt-etq.azul')).toContainText('Cono de 20 pies');
    await jug.mouse.up();
    await expect(jug.locator('.area-plantilla')).toHaveCount(0);
    await expect(jug.locator('.mf.en-area')).toHaveCount(0);
    await expect(dm.locator('.area-plantilla')).toHaveCount(0, { timeout: 5000 });
    await jug.locator('.mn-paleta').getByRole('radio', { name: 'Línea' }).click();
  });

  await test.step('al girar el móvil, lo del centro del mapa sigue en el centro', async () => {
    const desvio = async () => {
      const m = (await jug.locator('.mesa-tv-lienzo').boundingBox())!, b = (await suya.boundingBox())!;
      return { x: b.x + b.width / 2 - (m.x + m.width / 2), y: b.y + b.height / 2 - (m.y + m.height / 2) };
    };
    await jug.keyboard.press('m');
    await jug.setViewportSize({ width: 844, height: 390 });
    await jug.waitForTimeout(800);
    await jug.keyboard.press('f');
    await jug.waitForTimeout(300);
    const antes = await desvio();
    await jug.setViewportSize({ width: 390, height: 844 });
    await expect.poll(async () => { const d = await desvio(); return Math.hypot(d.x - antes.x, d.y - antes.y); }).toBeLessThan(40);
  });
});

test('al arrastrar, el espacio de otra criatura cuenta como terreno difícil para quien se mueve', async ({ browser }) => {
  // [5e] PHB, Moving Around Other Creatures: el espacio de un enemigo de tu tamaño es terreno difícil en las dos ediciones.
  // Antes la Mesa calculaba el terreno sin saber quién se movía y no lo contaba (ni las zonas «solo enemigos»).
  const dm = await (await browser.newContext()).newPage();
  await dm.goto('/');
  const elegir = dm.waitForEvent('filechooser');
  await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
  await (await elegir).setFiles({ name: 'prueba-movimiento.json', mimeType: 'application/json', buffer: Buffer.from(copiaConFichas()) });
  await expect(dm).toHaveURL(/party=/);
  await dm.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
  const u = new URL(dm.url());
  await dm.goto(`${u.pathname}${u.search}#mesa`);
  await expect(dm.locator('.mesa-tv-lienzo')).toHaveAttribute('data-escena', 'esc-prado');
  const suya = dm.locator('.mf:not(.fantasma)[data-ficha="ficha-blanca"]');
  await expect(suya).toBeVisible();
  const c = (await suya.boundingBox())!;
  const x = c.x + c.width / 2, y = c.y + c.height / 2;
  await dm.mouse.move(x, y);
  await dm.mouse.down();
  // Blancanieves (8,6) cruza al lobo (9,6) hasta (10,6): 5 + 10
  await dm.mouse.move(x + c.width * 1.5, y, { steps: 5 });
  await dm.mouse.move(x + c.width * 2, y, { steps: 5 });
  await expect(dm.locator('.mt-etq').first()).toContainText('15 pies');
  await expect(dm.locator('.mt-etq').first()).toContainText('5 de terreno difícil');
  await dm.mouse.up();
});
