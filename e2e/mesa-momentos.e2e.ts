// Los momentos de una escena (domain/momentos.ts, mesa/MomentosMesa.tsx) con dos navegadores, el Máster y una jugadora, contra
// el Supabase de mentira de este PC: el Máster suelta la imagen del puente caído (con el doble de resolución), lo prepara sin
// que a ella le llegue nada, lo enseña y vuelve atrás. Las fichas no se mueven de su sitio en la pantalla de nadie.
//   npx playwright test e2e/mesa-momentos.e2e.ts

import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { crc32, deflateSync } from 'node:zlib';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

/** Un PNG liso de ese tamaño. */
function png(ancho: number, alto: number, [r, g, b]: [number, number, number]): string {
  const trozo = (tipo: string, datos: Buffer) => {
    const cuerpo = Buffer.concat([Buffer.from(tipo), datos]), largo = Buffer.alloc(4), suma = Buffer.alloc(4);
    largo.writeUInt32BE(datos.length); suma.writeUInt32BE(crc32(cuerpo) >>> 0);
    return Buffer.concat([largo, cuerpo, suma]);
  };
  const cab = Buffer.alloc(13);
  cab.writeUInt32BE(ancho, 0); cab.writeUInt32BE(alto, 4); cab.set([8, 2, 0, 0, 0], 8);
  const fila = Buffer.concat([Buffer.from([0]), Buffer.alloc(ancho * 3, Buffer.from([r, g, b]))]);
  const datos = deflateSync(Buffer.concat(Array.from({ length: alto }, () => fila)));
  return `data:image/png;base64,${Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', cab), trozo('IDAT', datos), trozo('IEND', Buffer.alloc(0))]).toString('base64')}`;
}

interface Copia { estado: { personajes: { id: string; nombre: string }[]; [k: string]: unknown } }

function copiaConEscena(): string {
  const copia = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as Copia;
  const e = copia.estado;
  const blanca = e.personajes.find((p) => /Blancanieves/.test(p.nombre))!.id;
  e.documentos = [{ id: 'mapa-entero', titulo: 'Puente entero', texto: '', compartido: 'todos', imagenUrl: png(1400, 1000, [70, 90, 60]), creado: 1, actualizado: 1, recurso: { tipo: 'mapa', ancho: 1400, alto: 1000 } }];
  e.escenas = [{ id: 'esc-puente', nombre: 'Puente', visible: true, mapaId: 'mapa-entero', cuadricula: { px: 50 }, creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc-puente' };
  e.fichas = [{ id: 'ficha-blanca', escenaId: 'esc-puente', actorId: blanca, x: 14, y: 10, creada: 1, actualizada: 1 }];
  return JSON.stringify(copia);
}

/** Suelta en ese punto de la pantalla una imagen lisa. */
const soltar = (p: Page, x: number, y: number, nombre: string, ancho: number, alto: number, color: string) => p.evaluate(async ([cx, cy, n, w, h, col]) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = col; g.fillRect(0, 0, w, h);
  const blob = await new Promise<Blob>((ok) => { c.toBlob((b) => ok(b!)); });
  const dt = new DataTransfer();
  dt.items.add(new File([blob], n, { type: 'image/png' }));
  const el = document.elementFromPoint(cx, cy)!;
  for (const tipo of ['dragenter', 'dragover', 'drop']) el.dispatchEvent(new DragEvent(tipo, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: cx, clientY: cy }));
}, [x, y, nombre, ancho, alto, color] as const);

test('momentos: preparar el puente caído sin que se vea, enseñarlo y volver', async ({ browser }) => {
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();
  dm.on('dialog', (d) => { void d.accept(); });
  const errores: string[] = [];
  for (const p of [dm, jug]) p.on('pageerror', (e) => errores.push(e.message));
  let recibido = '';
  jug.on('response', (r) => { void r.text().then((t) => { recibido += t; }).catch(() => {}); });
  jug.on('websocket', (w) => w.on('framereceived', (f) => { recibido += String(f.payload); }));

  await test.step('el Máster abre la campaña y la jugadora entra con el código', async () => {
    await dm.goto('/');
    const elegir = dm.waitForEvent('filechooser');
    await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-momentos.json', mimeType: 'application/json', buffer: Buffer.from(copiaConEscena()) });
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
      await expect(p.locator('.mesa-tv-lienzo')).toHaveAttribute('data-escena', 'esc-puente');
      await expect(p.locator('.mf[data-ficha="ficha-blanca"]')).toBeVisible();
    }
    // La cámara de la jugadora va a su ficha al entrar
    await jug.waitForTimeout(1500);
  });

  const donde = async (p: Page) => (await p.locator('.mf:not(.fantasma)[data-ficha="ficha-blanca"]').boundingBox())!;
  const antes = { dm: await donde(dm), jug: await donde(jug) };
  const quieta = async () => {
    for (const [p, a] of [[dm, antes.dm], [jug, antes.jug]] as const) {
      const b = await donde(p);
      for (const k of ['x', 'y', 'width'] as const) expect(Math.abs(b[k] - a[k]), k).toBeLessThan(2);
    }
  };
  const tira = dm.getByRole('region', { name: 'Momentos de la escena' });
  const casillaJug = () => jug.locator('.mesa-tv-lienzo').getAttribute('data-casilla');

  await test.step('suelta la imagen: «Otro momento», y se queda preparándolo', async () => {
    await expect(tira).toHaveCount(0);
    await soltar(dm, antes.dm.x - 200, antes.dm.y, 'Puente_caido.png', 2800, 2000, '#5a3a30');
    await dm.getByRole('dialog', { name: 'Qué es esta imagen' }).getByRole('button', { name: /Otro momento/ }).click();
    const d = dm.getByRole('dialog', { name: 'Otro momento de la escena' });
    await expect(d.getByRole('textbox')).toHaveValue('Puente caido');
    await expect(d).toContainText('hasta que enseñes el momento');
    await dm.screenshot({ path: 'test-results/momentos-dialogo.png' });
    await d.getByRole('button', { name: 'Crear y prepararlo' }).click();
    await expect(dm.locator('.mesa-tv-cinta')).toContainText('Preparas Puente caido');
    await expect(tira.getByRole('listitem')).toHaveCount(2);
    // Mientras se prepara no hay fichas: son de la escena puesta
    await expect(dm.locator('.mf[data-ficha="ficha-blanca"]')).toHaveCount(0);
  });

  await test.step('un objeto puesto mientras se prepara es solo de ese momento', async () => {
    await soltar(dm, antes.dm.x - 150, antes.dm.y, 'Escombros.png', 300, 300, '#222222');
    await dm.getByRole('dialog', { name: 'Qué es esta imagen' }).getByRole('button', { name: /Objeto del mapa/ }).click();
    await expect(dm.locator('div.pz[data-pieza]')).toHaveCount(1);
    await dm.waitForTimeout(1000);
    await dm.screenshot({ path: 'test-results/momentos-preparando.png' });
  });

  await test.step('a la jugadora no le ha llegado nada, ni recargando', async () => {
    await dm.waitForTimeout(2500);
    await jug.reload();
    await expect(jug.locator('.mf[data-ficha="ficha-blanca"]')).toBeVisible();
    expect(recibido).toContain('Puente entero');
    expect(recibido).not.toContain('Puente caido');
    expect(recibido).not.toContain('Escombros');
    await jug.waitForTimeout(1500);
    antes.jug = await donde(jug);
  });

  await test.step('lo enseña: cambia para las dos y ninguna ficha se mueve', async () => {
    await dm.locator('.mesa-tv-cinta').getByRole('button', { name: 'Enseñarlo' }).click();
    await expect(tira.locator('.puesto')).toContainText('Puente caido');
    await expect(dm.locator('.mesa-tv-cinta')).toHaveCount(0);
    await expect.poll(casillaJug, { timeout: 30_000 }).toBe('100');
    await expect.poll(() => recibido.includes('Escombros'), { timeout: 30_000 }).toBe(true);
    await jug.waitForTimeout(1500);
    await quieta();
    await dm.screenshot({ path: 'test-results/momentos-dm.png' });
    await jug.screenshot({ path: 'test-results/momentos-jugadora.png' });
    await expect(jug.locator('.mo-tira')).toHaveCount(0);
  });

  await test.step('un clic en la miniatura vuelve atrás, y Ctrl + Z lo deshace', async () => {
    await tira.getByRole('button', { name: /^Al principio/ }).click();
    await expect.poll(casillaJug, { timeout: 30_000 }).toBe('50');
    await expect(dm.locator('div.pz[data-pieza]')).toHaveCount(0);
    await jug.waitForTimeout(1500);
    await quieta();
    await dm.keyboard.press('Control+z');
    await expect.poll(casillaJug, { timeout: 30_000 }).toBe('100');
    await expect(dm.locator('div.pz[data-pieza]')).toHaveCount(1);
  });

  await test.step('el objeto se puede dejar en los dos, y al borrar el otro la escena vuelve a ser normal', async () => {
    await dm.locator('div.pz[data-pieza]').click({ button: 'right' });
    await dm.getByRole('menuitemcheckbox', { name: /Al principio/ }).click();
    await dm.screenshot({ path: 'test-results/momentos-menu.png' });
    await dm.keyboard.press('Escape');
    await tira.getByRole('button', { name: 'Opciones de Al principio' }).click();
    await dm.getByRole('menuitem', { name: 'Borrar el momento' }).click();
    await expect(tira).toHaveCount(0);
    await expect(dm.locator('div.pz[data-pieza]')).toHaveCount(1);
  });
  expect(errores).toEqual([]);
});
