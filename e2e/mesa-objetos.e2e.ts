// Los objetos del mapa (domain/piezas.ts, mesa/PiezasMesa.tsx) con dos navegadores, el Máster y una jugadora, contra el
// Supabase de mentira de este PC: el Máster suelta la imagen de un huevo sobre el mapa, lo mueve, lo estira, lo gira, lo
// esconde y lo quita. A la jugadora le llega solo lo que está a la vista, y no puede tocarlo.
//   npx playwright test e2e/mesa-objetos.e2e.ts

import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

interface Copia { estado: { personajes: { id: string; nombre: string }[]; [k: string]: unknown } }

function copiaConEscena(): string {
  const copia = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as Copia;
  const e = copia.estado;
  const blanca = e.personajes.find((p) => /Blancanieves/.test(p.nombre))!.id;
  e.escenas = [{ id: 'esc-nido', nombre: 'Nido', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc-nido' };
  e.fichas = [{ id: 'ficha-blanca', escenaId: 'esc-nido', actorId: blanca, x: 20, y: 12, creada: 1, actualizada: 1 }];
  return JSON.stringify(copia);
}

/** Suelta en ese punto de la pantalla una imagen pintada aquí mismo: un huevo, con el fondo transparente. */
const soltarHuevo = (p: Page, x: number, y: number) => p.evaluate(async ([cx, cy]) => {
  const c = document.createElement('canvas');
  c.width = 400; c.height = 500;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(160, 180, 20, 200, 270, 260);
  r.addColorStop(0, '#ffb56b'); r.addColorStop(0.6, '#b8341f'); r.addColorStop(1, '#4d0f12');
  g.fillStyle = r;
  g.beginPath(); g.ellipse(200, 260, 180, 230, 0, 0, 7); g.fill();
  const blob = await new Promise<Blob>((ok) => { c.toBlob((b) => ok(b!)); });
  const dt = new DataTransfer();
  dt.items.add(new File([blob], 'huevo_de-dragon.png', { type: 'image/png' }));
  const el = document.elementFromPoint(cx, cy)!;
  for (const tipo of ['dragenter', 'dragover', 'drop']) el.dispatchEvent(new DragEvent(tipo, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: cx, clientY: cy }));
}, [x, y] as const);

test('objetos del mapa: soltar una imagen, moverla, estirarla, girarla, esconderla y quitarla', async ({ browser }) => {
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();
  dm.on('dialog', (d) => { void d.accept(); });
  const errores: string[] = [];
  for (const p of [dm, jug]) p.on('pageerror', (e) => errores.push(e.message));
  /** Todo lo que le llega a la jugadora por la red. */
  let recibido = '';
  jug.on('response', (r) => { void r.text().then((t) => { recibido += t; }).catch(() => {}); });
  jug.on('websocket', (w) => w.on('framereceived', (f) => { recibido += String(f.payload); }));

  await test.step('el Máster abre la campaña y la jugadora entra con el código', async () => {
    await dm.goto('/');
    const elegir = dm.waitForEvent('filechooser');
    await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-objetos.json', mimeType: 'application/json', buffer: Buffer.from(copiaConEscena()) });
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
      await expect(p.locator('.mesa-tv-lienzo')).toHaveAttribute('data-escena', 'esc-nido');
    }
  });

  const pieza = dm.locator('div.pz[data-pieza]');
  const ficha = dm.locator('.mf:not(.fantasma)[data-ficha="ficha-blanca"]');
  const casilla = (await ficha.boundingBox())!;
  const lado = casilla.width;
  const centro = async () => { const b = (await pieza.first().boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2, ancho: b.width, alto: b.height }; };
  const lista = dm.getByRole('list', { name: 'Objetos de la escena' }).getByRole('listitem');

  await test.step('suelta el huevo: se pregunta qué es, y entra con la proporción de la imagen', async () => {
    await soltarHuevo(dm, casilla.x - lado * 3, casilla.y);
    const pregunta = dm.getByRole('dialog', { name: 'Qué es esta imagen' });
    await expect(pregunta).toContainText('Huevo de dragon');
    await expect(pregunta.getByRole('button', { name: /Escena nueva/ })).toBeVisible();
    await dm.screenshot({ path: 'test-results/objetos-pregunta.png' });
    await pregunta.getByRole('button', { name: /Objeto del mapa/ }).click();
    await expect(pieza).toHaveCount(1);
    const c = await centro();
    expect(c.ancho / c.alto).toBeCloseTo(0.8, 1);
    expect(c.alto).toBeCloseTo(lado, -1);
    expect(Math.abs(c.x - (casilla.x - lado * 3))).toBeLessThan(3);
  });

  await test.step('lo arrastra a cualquier sitio, sin encajarlo en la cuadrícula', async () => {
    const a = await centro();
    await dm.mouse.move(a.x, a.y);
    await dm.mouse.down();
    await dm.mouse.move(a.x - lado * 1.3, a.y + lado * 0.7, { steps: 6 });
    await dm.mouse.up();
    const b = await centro();
    expect(Math.abs(b.x - (a.x - lado * 1.3))).toBeLessThan(3);
    expect(Math.abs(b.y - (a.y + lado * 0.7))).toBeLessThan(3);
  });

  await test.step('lo estira por la esquina guardando la proporción, y lo gira', async () => {
    const a = await centro();
    const asa = (await dm.locator('.mf-asas.pz .mf-asa.se').boundingBox())!;
    await dm.mouse.move(asa.x + asa.width / 2, asa.y + asa.height / 2);
    await dm.mouse.down();
    await dm.mouse.move(asa.x + a.ancho, asa.y + a.alto, { steps: 6 });
    await dm.screenshot({ path: 'test-results/objetos-estirar.png' });
    await dm.mouse.up();
    const b = await centro();
    expect(b.ancho / a.ancho).toBeGreaterThan(1.6);
    expect(b.ancho / b.alto).toBeCloseTo(0.8, 1);
    const giro = (await dm.locator('.mf-asas.pz .mf-asa-giro').boundingBox())!;
    await dm.mouse.move(giro.x + giro.width / 2, giro.y + giro.height / 2);
    await dm.mouse.down();
    await dm.keyboard.down('Shift');
    await dm.mouse.move(b.x + b.ancho, b.y + b.alto, { steps: 8 });
    await dm.mouse.up();
    await dm.keyboard.up('Shift');
    await expect(pieza).toHaveAttribute('style', /rotate: 90deg/);
  });

  await test.step('la jugadora lo recibe, y no tiene dónde agarrarlo', async () => {
    await expect.poll(() => recibido.includes('Huevo de dragon'), { timeout: 30_000 }).toBe(true);
    await expect(jug.locator('.pz')).toHaveCount(0);
    await jug.waitForTimeout(800);
    await jug.screenshot({ path: 'test-results/objetos-jugadora.png' });
  });

  await test.step('desde el cajón se esconde: ni ella lo ve ni le vuelve a llegar', async () => {
    await dm.getByRole('button', { name: 'Objetos del mapa', exact: true }).click();
    await expect(lista).toHaveCount(1);
    await lista.getByRole('button', { name: /^Esconder/ }).click();
    await expect(lista).toContainText('escondido');
    await dm.screenshot({ path: 'test-results/objetos-cajon.png' });
    await dm.waitForTimeout(2500);
    recibido = '';
    await jug.reload();
    await expect(jug.locator('.mesa-tv-lienzo')).toHaveAttribute('data-escena', 'esc-nido');
    await expect(jug.locator('.mf[data-ficha="ficha-blanca"]')).toBeVisible();
    expect(recibido).toContain('esc-nido');
    expect(recibido).not.toContain('Huevo de dragon');
    await jug.waitForTimeout(800);
    await jug.screenshot({ path: 'test-results/objetos-jugadora-sin.png' });
  });

  await test.step('encima de las fichas: a la jugadora le tapa su ficha', async () => {
    await dm.getByRole('button', { name: 'Objetos del mapa', exact: true }).click();
    await pieza.click({ button: 'right' });
    const menu = dm.getByRole('menu', { name: /Huevo/ });
    await menu.getByRole('menuitem', { name: /encima de las fichas/ }).click();
    await pieza.click({ button: 'right' });
    await dm.getByRole('menuitem', { name: /Enseñar a los jugadores/ }).click();
    await expect(jug.locator('img.pz-encima')).toHaveCount(1, { timeout: 30_000 });
  });

  await test.step('bloqueado, el ratón lo atraviesa; se desbloquea en el cajón', async () => {
    await pieza.click({ button: 'right' });
    await dm.getByRole('menuitem', { name: /^Bloquear/ }).click();
    await expect(pieza).toHaveClass(/quieta/);
    await dm.getByRole('button', { name: 'Objetos del mapa', exact: true }).click();
    await lista.getByRole('button', { name: /^Desbloquear/ }).click();
    await expect(pieza).not.toHaveClass(/quieta/);
    await dm.getByRole('button', { name: 'Objetos del mapa', exact: true }).click();
  });

  await test.step('las flechas mantenidas lo empujan, y se deshacen de una vez', async () => {
    await pieza.click();
    const a = await centro();
    for (let i = 0; i < 12; i++) await dm.keyboard.down('ArrowRight');
    await dm.keyboard.up('ArrowRight');
    const b = await centro();
    expect(b.x - a.x).toBeGreaterThan(lado * 1.1);
    // Sin esperar a que se guarde: Ctrl + Z deshace el empujón entero, y no lo de antes
    await dm.keyboard.press('Control+z');
    await expect.poll(async () => Math.abs((await centro()).x - a.x)).toBeLessThan(2);
    await expect(pieza).toHaveCount(1);
  });

  await test.step('Supr lo quita, Ctrl + Z lo devuelve', async () => {
    await pieza.click();
    await dm.keyboard.press('Delete');
    await expect(pieza).toHaveCount(0);
    await expect(jug.locator('img.pz-encima')).toHaveCount(0, { timeout: 30_000 });
    await dm.keyboard.press('Control+z');
    await expect(pieza).toHaveCount(1);
  });
  expect(errores).toEqual([]);
});
