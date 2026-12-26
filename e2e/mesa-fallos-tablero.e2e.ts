// Fallos del tablero encontrados en la revisión del 2026-12-25, con navegadores de verdad contra el Supabase de mentira de
// este PC (sin nube) y la campaña de princesas:
// - la barra espaciadora no se queda «pegada» al cambiar de ventana ni al soltarla dentro de un campo de texto;
// - un arrastre que el Máster corta (llevando al grupo a otra escena) no deja secuestradas P, Retroceso ni el clic derecho
//   ni sigue mandando la ruta a los demás;
// - el cartel «El Máster os lleva a…» sale en cada viaje;
// - mantener Ctrl+Z deshace un solo paso;
// - con la Mesa abierta en dos pestañas del Máster, lo automático (los agarres) se hace una sola vez.
//   npx playwright test e2e/mesa-fallos-tablero.e2e.ts

import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';
interface Copia { estado: { personajes: { id: string; nombre: string }[]; [k: string]: unknown } }

function copia(): string {
  const c = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as Copia;
  const e = c.estado;
  const blanca = e.personajes.find((p) => /Blancanieves/.test(p.nombre))!.id, otra = e.personajes.find((p) => p.id !== blanca)!.id;
  e.escenas = [
    { id: 'esc-prado', nombre: 'Prado del castillo', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 },
    { id: 'esc-cueva', nombre: 'Cueva de los enanitos', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 },
  ];
  e.mesa = { activa: 'esc-prado' };
  e.bestiario = [...((e.bestiario as unknown[]) ?? []), { id: 'c-lobo-f', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', ca: 13, pv: 11, caracteristicas: { fue: 12, des: 12, con: 10, int: 3, sab: 10, car: 6 }, habilidades: [], botin: [], creada: 1, actualizada: 1 }];
  // El lobo está agarrado por Cenicienta (la otra princesa): si ella se mueve, el lobo va detrás
  e.instancias = [{ id: 'lobo-1', criaturaId: 'c-lobo-f', nombre: 'Lobo 1', numero: 1, pvActual: 11, pvMax: 11, condiciones: ['Agarrado'], detalleCondiciones: { agarrado: { origen: otra } }, creada: 1 }];
  const f = (id: string, actorId: string, x: number, y: number) => ({ id, escenaId: 'esc-prado', actorId, x, y, creada: 1, actualizada: 1 });
  e.fichas = [f('ficha-blanca', blanca, 10, 8), f('ficha-otra', otra, 14, 8), f('ficha-lobo', 'lobo-1', 15, 8)];
  return JSON.stringify(c);
}

const ficha = (p: Page, id: string) => p.locator(`.mf:not(.fantasma)[data-ficha="${id}"]`);
const izquierda = (l: Locator) => l.evaluate((el) => (el as HTMLElement).style.left);
const arriba = (l: Locator) => l.evaluate((el) => (el as HTMLElement).style.top);

async function quieta(l: Locator) {
  let ultima = '';
  await expect.poll(async () => { const c = JSON.stringify(await l.boundingBox()); const q = c === ultima; ultima = c; return q; }, { intervals: [400] }).toBe(true);
}

/** Lo que manda una página por el canal en vivo (los arrastres de los demás viajan por ahí). */
function espiarEnviado(page: Page): string[] {
  const textos: string[] = [];
  page.on('websocket', (ws) => ws.on('framesent', (f) => { textos.push(typeof f.payload === 'string' ? f.payload : f.payload.toString('utf8')); }));
  return textos;
}

async function abrir(browser: Browser) {
  const ctxDm = await browser.newContext();
  const dm = await ctxDm.newPage();
  const jug = await (await browser.newContext()).newPage();
  const enviado = espiarEnviado(jug);
  await dm.goto('/');
  const elegir = dm.waitForEvent('filechooser');
  await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
  await (await elegir).setFiles({ name: 'prueba-fallos.json', mimeType: 'application/json', buffer: Buffer.from(copia()) });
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
  return { dm, jug, ctxDm, enviado };
}

/** El Máster lleva al grupo a una escena desde su cajón. */
async function llevarGrupo(dm: Page, nombre: string) {
  const cajon = dm.getByRole('dialog', { name: 'Escenas' });
  if (!await cajon.isVisible()) await dm.getByRole('button', { name: 'Escenas', exact: true }).click();
  await cajon.getByRole('button', { name: `Opciones de ${nombre}` }).click();
  await dm.getByRole('menu', { name: `Opciones de ${nombre}` }).getByRole('menuitem', { name: 'Llevar al grupo aquí' }).click();
}

test('fallos del tablero: espacio, arrastre cortado, cartel del viaje, Ctrl+Z y dos pestañas del Máster', async ({ browser }) => {
  test.slow();
  const { dm, jug, ctxDm, enviado } = await abrir(browser);

  await test.step('el Máster lleva al grupo a otra escena mientras la jugadora arrastra: P, Retroceso y la ruta quedan libres', async () => {
    const suya = ficha(jug, 'ficha-blanca');
    await quieta(suya);
    const c = (await suya.boundingBox())!;
    await jug.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
    await jug.mouse.down();
    await jug.mouse.move(c.x + c.width / 2 + c.width, c.y + c.height / 2, { steps: 4 });
    await jug.mouse.move(c.x + c.width / 2 + c.width * 2, c.y + c.height / 2, { steps: 4 });
    // El arrastre está en marcha: la ficha va con el ratón y su ruta viaja a los demás
    expect(await suya.evaluate((el) => (el as HTMLElement).style.translate)).not.toBe('');
    await expect.poll(() => enviado.some((t) => t.includes('"tipo":"arrastre"'))).toBe(true);
    await llevarGrupo(dm, 'Cueva de los enanitos');
    await expect(jug.locator('.mesa-tv-lienzo')).toHaveAttribute('data-escena', 'esc-cueva');
    // Con la ficha ya fuera de su escena, el arrastre se ha acabado: P y Retroceso vuelven a ser de quien los pulse
    await jug.evaluate(() => {
      (window as unknown as { teclasPrueba: string[] }).teclasPrueba = [];
      document.addEventListener('keydown', (e) => { if (e.defaultPrevented) (window as unknown as { teclasPrueba: string[] }).teclasPrueba.push(e.key); });
    });
    // React suelta las teclas en el pintado siguiente al cambio de escena
    await jug.evaluate(() => new Promise((listo) => requestAnimationFrame(() => setTimeout(listo, 50))));
    await jug.keyboard.press('p');
    await jug.keyboard.press('Backspace');
    expect.soft(await jug.evaluate(() => (window as unknown as { teclasPrueba: string[] }).teclasPrueba)).toEqual([]);
    // Y deja de mandar la ruta a los demás cada segundo
    const arrastres = () => enviado.filter((t) => t.includes('"tipo":"arrastre"')).length;
    await jug.waitForTimeout(500);
    const ya = arrastres();
    await jug.waitForTimeout(3000);
    expect.soft(arrastres()).toBe(ya);
    await jug.mouse.up();
  });

  await test.step('el cartel del viaje sale también la segunda vez, aunque la escena cambie mientras se ve', async () => {
    const cartel = jug.locator('.mesa-tv-letrero');
    await expect(cartel).toHaveCount(0, { timeout: 6000 });
    // Segundo viaje: el Máster lleva al grupo al prado y, con el cartel aún puesto, toca la escena (destapa la niebla)
    await llevarGrupo(dm, 'Prado del castillo');
    await expect(cartel).toContainText('Prado del castillo');
    await dm.getByRole('dialog', { name: 'Escenas' }).getByRole('button', { name: /^Prado del castillo/ }).first().click();
    await expect(dm.locator('.mesa-tv-lienzo')).toHaveAttribute('data-escena', 'esc-prado');
    // La niebla, con su tecla (N)
    await dm.keyboard.press('Escape');
    await dm.keyboard.press('n');
    await dm.getByRole('group', { name: 'Niebla' }).getByRole('button', { name: 'Destapar todo' }).click();
    await dm.getByRole('alertdialog').getByRole('button', { name: 'Destapar todo' }).click();
    await expect(dm.getByRole('alertdialog')).toBeHidden();
    // Se suelta la herramienta de la niebla
    await dm.keyboard.press('n');
    await expect(dm.getByRole('group', { name: 'Niebla' })).toBeHidden();
    await jug.waitForTimeout(3500);
    await expect.soft(cartel).toHaveCount(0);
    // Tercer viaje: el cartel tiene que verse
    await llevarGrupo(dm, 'Cueva de los enanitos');
    await expect(cartel).toContainText('Cueva de los enanitos');
    await jug.waitForTimeout(800);
    expect.soft(Number(await cartel.evaluate((el) => getComputedStyle(el).opacity))).toBeGreaterThan(0.5);
    // Y de vuelta al prado para lo que sigue
    await jug.waitForTimeout(3000);
    await llevarGrupo(dm, 'Prado del castillo');
    await expect(jug.locator('.mesa-tv-lienzo')).toHaveAttribute('data-escena', 'esc-prado');
    await dm.keyboard.press('Escape');
  });

  await test.step('Espacio pulsado al cambiar de ventana no se queda puesto: luego se arrastra la ficha, no el mapa', async () => {
    const suya = ficha(jug, 'ficha-blanca');
    await quieta(suya);
    const antes = await izquierda(suya);
    await jug.keyboard.down('Space');
    // Alt+Tab: la ventana pierde el foco y la tecla se suelta fuera, sin que la página se entere
    await jug.evaluate(() => window.dispatchEvent(new Event('blur')));
    const c = (await suya.boundingBox())!;
    await jug.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
    await jug.mouse.down();
    await jug.mouse.move(c.x + c.width / 2 + c.width, c.y + c.height / 2, { steps: 4 });
    await jug.mouse.move(c.x + c.width / 2 + c.width * 2, c.y + c.height / 2, { steps: 4 });
    await jug.mouse.up();
    await expect.soft.poll(() => izquierda(suya), { timeout: 4000 }).not.toBe(antes);
  });

  await test.step('Espacio soltado dentro de un campo de texto tampoco se queda puesto', async () => {
    const suya = ficha(jug, 'ficha-blanca');
    await quieta(suya);
    const antes = await arriba(suya);
    await jug.keyboard.down('Space');
    // Se suelta con el foco en un campo (como al pinchar en el chat con la barra pulsada)
    await jug.evaluate(() => {
      const i = document.createElement('input');
      i.id = 'campo-prueba';
      document.body.append(i);
      i.focus();
    });
    await jug.keyboard.up('Space');
    await jug.evaluate(() => document.getElementById('campo-prueba')?.remove());
    const c = (await suya.boundingBox())!;
    await jug.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
    await jug.mouse.down();
    await jug.mouse.move(c.x + c.width / 2, c.y + c.height / 2 + c.height, { steps: 4 });
    await jug.mouse.move(c.x + c.width / 2, c.y + c.height / 2 + c.height * 2, { steps: 4 });
    await jug.mouse.up();
    await expect.soft.poll(() => arriba(suya), { timeout: 4000 }).not.toBe(antes);
  });

  await test.step('con la Mesa en dos pestañas del Máster, el agarre arrastra al lobo una sola vez', async () => {
    await expect(dm.locator('.mesa-tv-lienzo')).toHaveAttribute('data-escena', 'esc-prado');
    const dm2 = await ctxDm.newPage();
    const u = new URL(dm.url());
    await dm2.goto(`${u.pathname}${u.search}`);
    // Cada pestaña entra en la campaña por su cuenta (lo de la sesión es de cada pestaña)
    await dm2.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
    await expect(dm2.getByRole('heading', { name: 'Elige tu campaña' })).toBeHidden();
    await dm2.goto(`${u.pathname}${u.search}#mesa`);
    await expect(dm2.locator('.mesa-tv-lienzo')).toHaveAttribute('data-escena', 'esc-prado');
    // Cada pestaña, las acciones que manda (sin repetir las que reintenta)
    const mandadas: Record<'1' | '2', Set<string>> = { '1': new Set(), '2': new Set() };
    for (const [n, p] of [['1', dm], ['2', dm2]] as const) {
      p.on('request', (r) => {
        if (!r.url().endsWith('/rpc/aplicar_accion')) return;
        const a = r.postDataJSON()?.p_accion;
        if (a?.tipo === 'mover-fichas') mandadas[n].add(a.id);
      });
    }
    await dm.bringToFront();
    const otra = ficha(dm, 'ficha-otra');
    await quieta(otra);
    const antesOtra = await arriba(otra);
    const c = (await otra.boundingBox())!;
    await dm.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
    await dm.mouse.down();
    await dm.mouse.move(c.x + c.width / 2, c.y + c.height / 2 + c.height, { steps: 4 });
    await dm.mouse.move(c.x + c.width / 2, c.y + c.height / 2 + c.height * 3, { steps: 4 });
    await dm.mouse.up();
    await expect.poll(() => arriba(ficha(dm, 'ficha-otra'))).not.toBe(antesOtra);
    // Dos movimientos en total: el de Cenicienta y el del lobo que va detrás (no uno por pestaña)
    const total = () => mandadas['1'].size + mandadas['2'].size;
    await expect.poll(total).toBeGreaterThanOrEqual(2);
    await dm.waitForTimeout(2500);
    expect.soft(total()).toBe(2);
    await dm2.close();
  });

  await test.step('mantener Ctrl+Z deshace un solo paso', async () => {
    const lobo = ficha(dm, 'ficha-blanca');
    const antes = await izquierda(lobo);
    // Tres movimientos del Máster con la ficha de Blancanieves, cada uno deshacible
    for (let i = 0; i < 3; i++) {
      await quieta(lobo);
      const c = (await lobo.boundingBox())!;
      await dm.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
      await dm.mouse.down();
      await dm.mouse.move(c.x + c.width / 2 + c.width, c.y + c.height / 2, { steps: 4 });
      await dm.mouse.move(c.x + c.width / 2 + c.width * 2, c.y + c.height / 2, { steps: 4 });
      await dm.mouse.up();
    }
    await expect.poll(() => izquierda(lobo)).not.toBe(antes);
    const tras3 = await izquierda(lobo);
    // Mantener la tecla: el navegador repite el keydown con `repeat`
    await dm.evaluate(async () => {
      const z = (repeat: boolean) => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, repeat, bubbles: true, cancelable: true }));
      z(false);
      // Como al dejarla pulsada: tras una pausa, una repetición cada pocos milisegundos
      await new Promise((ok) => setTimeout(ok, 500));
      for (let i = 0; i < 15; i++) { z(true); await new Promise((ok) => setTimeout(ok, 60)); }
    });
    await expect.poll(() => izquierda(lobo)).not.toBe(tras3);
    await dm.waitForTimeout(1500);
    // Un solo paso atrás: no ha vuelto al principio
    expect.soft(await izquierda(lobo)).not.toBe(antes);
  });
});

test('un trazo largo de pincel en la niebla se guarda entero, en trozos', async ({ browser }) => {
  const { dm } = await abrir(browser);
  const trazos: number[] = [];
  dm.on('response', async (r) => {
    if (!r.url().endsWith('/rpc/aplicar_accion') || r.request().postDataJSON()?.p_accion?.tipo !== 'niebla-trazo') return;
    trazos.push(r.status());
  });
  const blanca = ficha(dm, 'ficha-blanca');
  await quieta(blanca);
  const c = (await blanca.boundingBox())!;
  const casilla = c.width;
  // La niebla con el pincel más fino: así un garabato de unas pocas casillas ya pasa de 400 puntos
  await dm.keyboard.press('n');
  const paleta = dm.getByRole('group', { name: 'Niebla' });
  await paleta.getByRole('radio', { name: 'Tapar', exact: true }).click();
  await paleta.getByRole('radio', { name: 'Pincel' }).click();
  for (let i = 0; i < 8; i++) await dm.keyboard.press('[');
  // Un garabato en zigzag por debajo de las fichas: ocho pasadas de ocho casillas
  const x0 = c.x - casilla * 8, y0 = c.y + casilla * 2;
  await dm.mouse.move(x0, y0);
  await dm.mouse.down();
  for (let fila = 0; fila < 8; fila++) {
    const ida = fila % 2 === 0;
    await dm.mouse.move(ida ? x0 + casilla * 8 : x0, y0 + fila * casilla * 0.4, { steps: 200 });
    await dm.mouse.move(ida ? x0 + casilla * 8 : x0, y0 + (fila + 1) * casilla * 0.4, { steps: 10 });
  }
  await dm.mouse.up();
  // Se guarda en varios trozos y el servidor los acepta todos
  await expect.poll(() => trazos.length).toBeGreaterThan(1);
  await dm.waitForTimeout(1000);
  expect(trazos.every((s) => s >= 200 && s < 300)).toBe(true);
  await expect(dm.getByText('demasiado largo')).toHaveCount(0);
});
