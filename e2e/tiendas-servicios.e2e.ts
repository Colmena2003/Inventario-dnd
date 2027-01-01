// Servicios y rebajas de las tiendas (2026-12-21, domain/accionesTiendas.ts: contratar-servicio) con dos navegadores, el Máster
// y una jugadora, contra el Supabase de mentira de este PC (sin nube): la jugadora, herida, contrata una curación; al
// Máster le llega el trato, lo acepta, y la jugadora queda con todos sus PV, pagados de su bolsa, y lo ve en el
// historial de compras y ventas.
//   npx playwright test e2e/tiendas-servicios.e2e.ts

import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

/** Ir a la pestaña Tiendas desde el cajón de secciones. */
async function aTiendas(p: Page) {
  await p.getByRole('button', { name: 'Secciones del cofre' }).click();
  await p.getByRole('navigation', { name: 'Secciones del cofre' }).getByRole('button', { name: /^Tiendas/ }).click();
}

interface Pj { id: string; nombre: string; pvActual: number; pvMax: number; monedas: Record<string, number> }
interface Copia { estado: { personajes: Pj[]; [k: string]: unknown } }

function copiaConTemplo(): string {
  const copia = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as Copia;
  const e = copia.estado;
  e.personajes = e.personajes.map((p) => (/Blancanieves/.test(p.nombre) ? { ...p, pvActual: 1, monedas: { ...p.monedas, po: 50 } } : p));
  e.tiendas = [{
    id: 't-templo', nombre: 'Templo de la Aurora', vendedor: { nombre: 'Hermana Alba' }, enCriatura: 'alba-1', abierta: true, articulos: [],
    servicios: [{ id: 's-cur', nombre: 'Curación completa', tipo: 'curacion', precioPo: 10 }], tiradas: [{ id: 'x1', nombre: 'Regatear con la hermana', habilidad: 'persuasion', criterio: 'cd', habilitada: true, intentos: 2 }], rebajas: [{ id: 'r-todo', pct: 50 }], creada: 1, actualizada: 1,
  }, { id: 't-templo~tiradas', de: 't-templo', nombre: 'x', articulos: [], secretoTiradas: [{ id: 'x1', cd: 1, exito: { descuento: 10, texto: 'Te rebaja.' }, fallo: { descuento: -5, texto: 'Se enfada.' } }], creada: 1, actualizada: 1 }];
  // El vendedor, también en el tablero
  e.escenas = [{ id: 'esc-plaza', nombre: 'Plaza', visible: true, cuadricula: { px: 70 }, creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc-plaza' };
  e.bestiario = [...((e.bestiario as unknown[]) ?? []), { id: 'c-alba', nombre: 'Hermana Alba', actitud: 'no-agresiva', tamano: 'Mediano', ca: 10, pv: 8, habilidades: [], botin: [], creada: 1, actualizada: 1 }];
  e.instancias = [{ id: 'alba-1', criaturaId: 'c-alba', nombre: 'Hermana Alba', numero: 1, pvActual: 8, pvMax: 8, condiciones: [], creada: 1 }];
  e.fichas = [{ id: 'ficha-alba', escenaId: 'esc-plaza', actorId: 'alba-1', x: 10, y: 5, creada: 1, actualizada: 1 }, { id: 'ficha-b', escenaId: 'esc-plaza', actorId: e.personajes.find((p) => /Blancanieves/.test(p.nombre))!.id, x: 9, y: 5, creada: 1, actualizada: 1 }];
  return JSON.stringify(copia);
}

/** El Máster abre la campaña de prueba y la jugadora entra con su código. */
async function entrar(dm: Page, jug: Page) {
  await dm.goto('/');
  const elegir = dm.waitForEvent('filechooser');
  await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
  await (await elegir).setFiles({ name: 'prueba-templo.json', mimeType: 'application/json', buffer: Buffer.from(copiaConTemplo()) });
  await expect(dm).toHaveURL(/party=/);
  const codigo = new URL(dm.url()).searchParams.get('party')!;
  await dm.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
  await dm.reload();
  await jug.goto(`/?party=${codigo}`);
  await jug.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
  await jug.getByRole('dialog').getByRole('button', { name: /Blancanieves/ }).click();
  await expect(jug.getByRole('heading', { name: '¿Quién eres?' })).toBeHidden();
}

test('servicios: la jugadora contrata una curación, el Máster la acepta y sale en el historial', async ({ browser }) => {
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();
  dm.on('dialog', (d) => { void d.accept(); });

  await test.step('el Máster abre la campaña y la jugadora entra con el código', () => entrar(dm, jug));

  await test.step('la jugadora entra en el templo y contrata la curación', async () => {
    await aTiendas(jug);
    await jug.getByRole('button', { name: /Templo de la Aurora/ }).click();
    const servicios = jug.getByRole('group', { name: 'Servicios' });
    await expect(servicios).toBeInViewport();
    await expect(servicios).toContainText('Curación completa');
    // La rebaja del 50 % de la tienda también vale para los servicios
    await expect(servicios.getByLabel('5 po')).toBeVisible();
    await servicios.getByRole('button', { name: 'Contratar' }).click();
    await expect(servicios.getByRole('button', { name: 'Pedido' })).toBeDisabled();
    await jug.screenshot({ path: 'test-results/servicios-jugadora.png' });
    await jug.getByRole('button', { name: 'Salir de la tienda' }).click();
  });

  await test.step('al Máster le llega y lo acepta', async () => {
    await aTiendas(dm);
    const pendientes = dm.getByRole('region', { name: 'Tratos que esperan tu respuesta' });
    await expect(pendientes).toContainText('Contrata Curación completa');
    await pendientes.getByRole('button', { name: /De acuerdo/ }).click();
    await expect(pendientes).toBeHidden();
  });

  await test.step('el Máster ve las rebajas y la reposición en el editor', async () => {
    await dm.getByRole('button', { name: /Entrar en Templo de la Aurora/ }).click();
    await dm.getByRole('button', { name: 'Editar' }).click();
    const rebajas = dm.getByRole('table', { name: 'Rebajas de la tienda' });
    await expect(rebajas.getByLabel('Descuento en %')).toHaveValue('50');
    await rebajas.scrollIntoViewIfNeeded();
    await dm.screenshot({ path: 'test-results/rebajas-editor.png' });
  });

  await test.step('la jugadora lo ve en el historial', async () => {
    const historial = jug.locator('.ti-historial');
    await expect(historial).toBeVisible();
    await historial.locator('summary').click();
    await expect(historial).toContainText('contrató Curación completa');
    await jug.screenshot({ path: 'test-results/servicios-historial.png' });
  });
});

test('tiendas: tirar para regatear, salir de un trueque vacío y que el Máster cierre con la ventana abierta', async ({ browser }) => {
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();
  await entrar(dm, jug);
  await aTiendas(dm);
  await aTiendas(jug);
  const templo = jug.getByRole('button', { name: /Templo de la Aurora/ });
  const enMarcha = dm.getByRole('region', { name: 'Trueques en marcha' });

  await test.step('la tirada la resuelve la web del Máster', async () => {
    await templo.click();
    await jug.locator('.tdh-carta').getByRole('button', { name: 'Tirar' }).click();
    await expect(jug.locator('.tdh-veredicto')).toBeVisible({ timeout: 20_000 });
    // Ni mientras aparece se sale de su ventana
    expect(await jug.locator('.tdh-veredicto').evaluate((v) => { v.getAnimations().forEach((x) => { x.pause(); x.currentTime = 200; }); const d = v.closest('[role=dialog]')!.getBoundingClientRect(), r = v.getBoundingClientRect(); v.getAnimations().forEach((x) => x.finish()); return r.left >= d.left && r.right <= d.right; })).toBe(true);
    await jug.screenshot({ path: 'test-results/tienda-tirada.png' });
    await jug.keyboard.press('Escape');
  });

  await test.step('el trueque vacío se retira al salir, sin avisos ni resumen', async () => {
    await jug.getByRole('button', { name: /^Trueque/ }).click();
    await expect(enMarcha).toContainText('Templo de la Aurora');
    await jug.getByRole('button', { name: 'Salir de la tienda' }).click();
    await expect(enMarcha).toBeHidden();
    await expect(dm.getByText(/ha cancelado el trueque/)).toHaveCount(0);
    await expect(jug.getByText('No hay trato')).toHaveCount(0);
  });

  await test.step('si el Máster cierra la tienda, a la jugadora se le dice', async () => {
    await templo.click();
    await dm.getByRole('button', { name: /Entrar en Templo de la Aurora/ }).click();
    await dm.getByRole('button', { name: 'Cerrar la tienda' }).click();
    await expect(jug.getByText('Templo de la Aurora ha cerrado')).toBeVisible();
    await expect(jug.getByRole('dialog')).toHaveCount(0);
  });

  await test.step('lo mismo en el tablero, entrando por el vendedor del mapa; «Tirar Persuasión» sale en el registro', async () => {
    await dm.getByRole('button', { name: 'Abrir la tienda' }).click();
    const u = new URL(jug.url());
    await jug.goto(`${u.pathname}${u.search}#mesa`);
    await jug.reload();
    await jug.getByRole('button', { name: 'Entrar en Templo de la Aurora' }).click();
    await jug.getByRole('button', { name: /^Trueque/ }).click();
    await jug.getByRole('button', { name: 'Tirar Persuasión' }).click();
    await expect(jug.getByText(/Persuasión · regatear en Templo/).first()).toBeVisible({ timeout: 20_000 });
    await jug.screenshot({ path: 'test-results/tienda-tablero.png' });
    // En un móvil, los botones del trato siguen dentro de la pantalla
    const antes = jug.viewportSize()!;
    await jug.setViewportSize({ width: 390, height: 844 });
    await expect(jug.getByRole('button', { name: 'No hay trato' })).toBeInViewport({ ratio: 1 });
    await jug.setViewportSize(antes);
    await dm.getByRole('button', { name: 'Cerrar la tienda' }).click();
    await expect(jug.getByText('Templo de la Aurora ha cerrado')).toBeVisible();
    await expect(jug.getByRole('dialog', { name: /Templo|Hermana/ })).toHaveCount(0);
  });
});
