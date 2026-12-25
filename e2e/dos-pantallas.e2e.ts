// Jugar en dos pantallas: el tablero en una ventana y el cofre en otra, del mismo navegador (src/store/ventanas.ts). Con
// una jugadora en una campaña compartida, con el Máster (que no haga dos veces lo que su app hace sola) y en una campaña
// guardada solo en el navegador, donde las dos ventanas no tienen servidor que las ponga de acuerdo.
//   npm run test:e2e -- dos-pantallas

import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

interface Copia { estado: { personajes: { id: string; nombre: string }[]; [k: string]: unknown } }

function copia(): Copia {
  const c = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as Copia;
  const e = c.estado;
  const blanca = e.personajes.find((p) => /Blancanieves/.test(p.nombre))!.id;
  e.escenas = [{ id: 'esc-prado', nombre: 'Prado', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc-prado' };
  e.bestiario = [{ id: 'c-lobo', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', ca: 13, pv: 11, habilidades: [], botin: [], creada: 1, actualizada: 1 }];
  e.instancias = [{ id: 'lobo-1', criaturaId: 'c-lobo', nombre: 'Lobo 1', numero: 1, pvActual: 11, pvMax: 11, condiciones: [], creada: 1 }];
  const f = (id: string, actorId: string, x: number, y: number) => ({ id, escenaId: 'esc-prado', actorId, x, y, creada: 1, actualizada: 1 });
  e.fichas = [f('ficha-blanca', blanca, 20, 14), f('ficha-lobo', 'lobo-1', 21, 14)];
  e.cofres = [{ id: 'cofre-1', nombre: 'Arcón de prueba', tier: 1, visible: true, creado: 1, actualizado: 1, lineas: [{ id: 'l1', tipo: 'monedas', moneda: 'po', formula: '7' }] }];
  return c;
}

const errores: string[] = [];
const vigilar = (p: Page, quien: string) => {
  p.on('pageerror', (x) => errores.push(`${quien}: ${x.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|WebGL/i.test(m.text())) errores.push(`${quien}: ${m.text()}`); });
};
test.beforeEach(() => { errores.length = 0; });
test.afterEach(() => { expect(errores).toEqual([]); });

const registroDe = (p: Page) => p.getByRole('complementary', { name: 'Registro de partida' });
const abrirRegistro = async (p: Page) => {
  const b = p.getByRole('button', { name: 'Abrir el registro de partida' });
  if (await b.isVisible()) await b.click();
  await expect(registroDe(p)).toBeVisible();
};
const escribir = async (p: Page, texto: string) => {
  const caja = registroDe(p).getByLabel(/^Mensaje/);
  await caja.fill(texto);
  await caja.press('Enter');
};
const menu = (p: Page) => p.getByRole('button', { name: 'Secciones del cofre' });
const viaje = (p: Page) => p.locator('.viaje');

/** Desde el menú del cofre, abre el tablero en su ventana. */
async function partir(cofre: Page): Promise<Page> {
  await menu(cofre).click();
  const [mesa] = await Promise.all([cofre.waitForEvent('popup'), cofre.getByRole('button', { name: /Usar dos pantallas/ }).click()]);
  vigilar(mesa, 'mesa');
  await expect(mesa.locator('.mesa-tv-lienzo')).toHaveAttribute('data-escena', 'esc-prado', { timeout: 30_000 });
  await expect(viaje(cofre)).toHaveAccessibleName('Traer delante el tablero');
  await expect(viaje(mesa)).toHaveAccessibleName('Traer delante el cofre');
  return mesa;
}

async function abrirCampana(dm: Page): Promise<string> {
  await dm.goto('/');
  const elegir = dm.waitForEvent('filechooser');
  await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
  await (await elegir).setFiles({ name: 'prueba-pantallas.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(copia())) });
  await expect(dm).toHaveURL(/party=/);
  await dm.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
  return new URL(dm.url()).searchParams.get('party')!;
}

test('una jugadora con el tablero y el cofre en dos ventanas', async ({ browser }) => {
  const dm = await (await browser.newContext()).newPage();
  const codigo = await abrirCampana(dm);
  const cofre = await (await browser.newContext()).newPage();
  vigilar(cofre, 'cofre');
  await cofre.goto(`/?party=${codigo}`);
  await cofre.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
  await cofre.getByRole('dialog').getByRole('button', { name: /Blancanieves/ }).click();
  await expect(cofre.getByRole('heading', { name: '¿Quién eres?' })).toBeHidden();
  const mesa = await partir(cofre);
  const paginas = () => cofre.context().pages().length;

  await test.step('la ventana nueva ya sabe quién es, y las dos se ven igual en la mesa', async () => {
    await expect(mesa.getByRole('heading', { name: '¿Quién eres?' })).toBeHidden();
    await abrirRegistro(mesa);
    await abrirRegistro(cofre);
    await escribir(cofre, 'Hola desde el cofre');
    await expect(registroDe(mesa)).toContainText('Hola desde el cofre');
    await escribir(mesa, 'Y desde el tablero');
    await expect(registroDe(cofre)).toContainText('Y desde el tablero');
    await expect(registroDe(cofre).getByText('Hola desde el cofre')).toHaveCount(1);
  });

  await test.step('una tirada oculta sale en sus dos ventanas y no en la del Máster', async () => {
    const r = registroDe(cofre);
    await r.getByRole('combobox', { name: 'Prueba de habilidad' }).selectOption('sigilo');
    await r.getByTitle('Tiradas visibles para toda la party').click();
    // El modo elegido en una vale en la otra, y se gasta en las dos
    await registroDe(mesa).getByRole('radio', { name: 'Ventaja', exact: true }).click();
    await expect(r.getByRole('radio', { name: 'Ventaja', exact: true })).toBeChecked();
    await r.getByRole('button', { name: 'Tirar', exact: true }).click();
    await expect(registroDe(mesa).getByRole('radio', { name: 'Ventaja', exact: true })).not.toBeChecked();
    for (const p of [cofre, mesa]) {
      const t = registroDe(p).getByRole('article').filter({ hasText: 'Sigilo' });
      await expect(t).toHaveCount(1, { timeout: 30_000 });
      await expect(t).toContainText('Oculta');
    }
    await abrirRegistro(dm);
    await expect(registroDe(dm)).toContainText('Hola desde el cofre');
    await expect(registroDe(dm).getByRole('article').filter({ hasText: 'Sigilo' })).toHaveCount(0);
    await r.getByTitle(/Tiradas ocultas/).click();
  });

  await test.step('apunta en el mapa y ataca desde la ficha del cofre: la tirada lleva su objetivo', async () => {
    const lobo = mesa.locator('.mf:not(.fantasma)[data-ficha="ficha-lobo"]');
    await lobo.hover();
    await mesa.keyboard.press('t');
    await expect(lobo).toHaveClass(/\bobjetivo\b/);
    await menu(cofre).click();
    await cofre.getByRole('navigation', { name: 'Secciones del cofre' }).getByRole('button', { name: /^Individual/ }).click();
    await cofre.getByRole('button', { name: /ataque con Hoja del Alba/i }).first().click();
    await expect(registroDe(mesa).getByRole('article').filter({ hasText: 'Hoja del Alba' }).filter({ hasText: 'Lobo 1' }).first()).toBeVisible({ timeout: 30_000 });
  });

  await test.step('ir al otro lado no cambia esta ventana ni abre una tercera', async () => {
    await viaje(mesa).click();
    await viaje(cofre).click();
    await mesa.waitForTimeout(500);
    expect(paginas()).toBe(2);
    await expect(mesa.locator('.mesa-tv')).toBeVisible();
    await expect(cofre.locator('.topbar')).toBeVisible();
    expect(new URL(cofre.url()).hash).toBe('');
  });

  await test.step('al recargar cualquiera de las dos, se vuelven a encontrar', async () => {
    await mesa.reload();
    await expect(viaje(mesa)).toHaveAccessibleName('Traer delante el cofre', { timeout: 30_000 });
    await cofre.reload();
    await expect(viaje(cofre)).toHaveAccessibleName('Traer delante el tablero', { timeout: 30_000 });
    await viaje(mesa).click();
    await viaje(cofre).click();
    await mesa.waitForTimeout(500);
    expect(paginas()).toBe(2);
  });

  await test.step('volver a una ventana cierra la segunda y todo sigue como antes', async () => {
    await menu(cofre).click();
    await Promise.all([mesa.waitForEvent('close'), cofre.getByRole('button', { name: /Volver a una ventana/ }).click()]);
    await expect(viaje(cofre)).toHaveAccessibleName('Ir al tablero');
    await viaje(cofre).click();
    await expect(cofre.locator('.mesa-tv')).toBeVisible();
    // Y al revés: desde el tablero, el cofre en su ventana; cerrarla con su aspa también vale
    const [otra] = await Promise.all([cofre.waitForEvent('popup'), cofre.getByRole('button', { name: 'Usar dos pantallas' }).click()]);
    vigilar(otra, 'cofre 2');
    await expect(viaje(otra)).toHaveAccessibleName('Traer delante el tablero', { timeout: 30_000 });
    await otra.close();
    await expect(viaje(cofre)).toHaveAccessibleName('Ir al cofre');
  });

  await Promise.all([dm.context().close(), cofre.context().close()]);
});

test('una campaña guardada solo en el navegador: las dos ventanas no se pisan', async ({ browser }) => {
  const cofre = await (await browser.newContext()).newPage();
  vigilar(cofre, 'cofre');
  await cofre.goto('/');
  await cofre.evaluate((estado) => {
    localStorage.setItem('cofre:campanas-locales', JSON.stringify(['local-prueba']));
    localStorage.setItem('cofre:local:local-prueba', JSON.stringify({ estado, actualizado: Date.now() }));
    localStorage.setItem('cofre:rol:local-prueba', JSON.stringify({ tipo: 'dm' }));
    sessionStorage.setItem('cofre:abierta', JSON.stringify({ id: 'local-prueba', local: true }));
  }, copia().estado);
  await cofre.reload();
  const mesa = await partir(cofre);
  await abrirRegistro(mesa);
  await abrirRegistro(cofre);
  for (let i = 1; i <= 3; i++) { await escribir(cofre, `cofre ${i}`); await escribir(mesa, `mesa ${i}`); }
  for (const p of [cofre, mesa]) for (let i = 1; i <= 3; i++) for (const q of ['cofre', 'mesa']) await expect(registroDe(p).getByText(`${q} ${i}`, { exact: true })).toHaveCount(1);
  // Lo guardado en el navegador lo tiene todo, y una sola vez
  const guardado = () => cofre.evaluate(() => {
    const e = (JSON.parse(localStorage.getItem('cofre:local:local-prueba')!) as { estado: { registro: { texto?: string }[] } }).estado;
    return e.registro.map((x) => x.texto).filter((x) => /^(cofre|mesa) \d$/.test(x ?? '')).sort();
  });
  await expect.poll(guardado).toEqual(['cofre 1', 'cofre 2', 'cofre 3', 'mesa 1', 'mesa 2', 'mesa 3']);
  // Con la dirección que da la web, una ventana abierta a mano entra sola también en una campaña de este navegador
  await mesa.close();
  const amano = await cofre.context().newPage();
  vigilar(amano, 'a mano');
  await amano.goto('/?abrir=local-prueba#mesa');
  await expect(viaje(cofre)).toHaveAccessibleName('Traer delante el tablero', { timeout: 30_000 });
  await expect(registroDe(amano).or(amano.getByRole('button', { name: 'Abrir el registro de partida' })).first()).toBeVisible();
  await cofre.context().close();
});

test('el Máster con dos ventanas: su app abre el cofre de botín una sola vez, y el rol vale en las dos', async ({ browser }) => {
  const dm = await (await browser.newContext()).newPage();
  vigilar(dm, 'cofre');
  await abrirCampana(dm);
  const mesa = await partir(dm);
  const abiertos: string[] = [];
  for (const [p, quien] of [[dm, 'cofre'], [mesa, 'mesa']] as const) p.on('request', (r) => { if (/aplicar_accion/.test(r.url()) && /"abrir-cofre"/.test(r.postData() ?? '')) abiertos.push(quien); });
  await dm.getByRole('complementary', { name: 'Cofres a la vista' }).getByRole('button', { name: 'Abrir para todos' }).click();
  await expect.poll(() => abiertos.length).toBeGreaterThan(0);
  // La apertura se ve en las dos ventanas; pasado un momento, sigue habiéndose abierto una vez
  for (const p of [dm, mesa]) await expect(p.getByRole('dialog', { name: /Arcón de prueba/ })).toBeVisible();
  await dm.waitForTimeout(1500);
  expect(abiertos).toHaveLength(1);
  // El primer Escape salta la animación y el segundo cierra
  for (const p of [dm, mesa]) {
    await expect(async () => {
      await p.keyboard.press('Escape');
      await expect(p.getByRole('dialog', { name: /Arcón de prueba/ })).toBeHidden({ timeout: 500 });
    }).toPass();
  }
  await abrirRegistro(dm);
  await abrirRegistro(mesa);
  await escribir(mesa, 'todo en marcha');
  await expect(registroDe(dm)).toContainText('todo en marcha');
  // Cambia de rol en una: la otra va detrás
  await dm.getByRole('button', { name: /Eres|DM/ }).first().click();
  await dm.getByRole('dialog').getByRole('button', { name: /Blancanieves/ }).click();
  await expect(mesa.getByRole('button', { name: 'Escenas', exact: true })).toHaveCount(0);
  for (const p of [dm, mesa]) await expect(p.getByText('Otro jugador ha cambiado eso')).toHaveCount(0);
  await dm.context().close();
});

test('si el navegador bloquea la ventana, sale en una pestaña; y si tampoco, se abre a mano y se reconocen', async ({ browser }) => {
  const dm = await (await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] })).newPage();
  vigilar(dm, 'cofre');
  await abrirCampana(dm);
  // Lo que hace una extensión que bloquea ventanas: window.open devuelve null aunque estén permitidas
  await dm.evaluate(() => {
    const abrir = window.open.bind(window);
    window.open = (u, n, forma) => (forma ? null : abrir(u, n));
  });
  const mesa = await partir(dm);
  await expect(dm.getByText(/Se ha abierto en una pestaña/)).toBeVisible();
  await menu(dm).click();
  await Promise.all([mesa.waitForEvent('close'), dm.getByRole('button', { name: /Volver a una ventana/ }).click()]);
  await expect(viaje(dm)).toHaveAccessibleName('Ir al tablero');

  await dm.evaluate(() => { window.open = () => null; });
  const pedir = async () => {
    await menu(dm).click();
    await dm.getByRole('button', { name: /Usar dos pantallas/ }).click();
    return dm.getByRole('alertdialog').or(dm.getByRole('dialog')).filter({ hasText: 'Abre tú la segunda ventana' });
  };
  await expect(await pedir()).toBeVisible();
  await dm.keyboard.press('Escape');
  await (await pedir()).getByRole('button', { name: 'Copiar la dirección' }).click();
  await expect(dm.getByText('Dirección copiada')).toBeVisible();
  const amano = await dm.context().newPage();
  vigilar(amano, 'a mano');
  await amano.goto(await dm.evaluate(() => navigator.clipboard.readText()));
  await expect(viaje(dm)).toHaveAccessibleName('Traer delante el tablero', { timeout: 30_000 });
  expect(new URL(amano.url()).searchParams.has('abrir')).toBe(false);
  // Ese enlace, en el navegador de otro, no se salta la pantalla de inicio
  const otro = await (await browser.newContext()).newPage();
  await otro.goto(await dm.evaluate(() => navigator.clipboard.readText()));
  await expect(otro.getByRole('complementary').getByRole('button', { name: 'Entrar' })).toBeVisible();
  await otro.context().close();
  await amano.close();
  await expect(viaje(dm)).toHaveAccessibleName('Ir al tablero');

  const v = await pedir();
  const [enlace] = await Promise.all([dm.waitForEvent('popup'), v.getByRole('link', { name: 'este enlace' }).click()]);
  vigilar(enlace, 'enlace');
  await expect(viaje(enlace)).toHaveAccessibleName('Traer delante el cofre', { timeout: 30_000 });
  await v.getByRole('button', { name: 'Cerrar' }).click();
  await dm.context().close();
});
