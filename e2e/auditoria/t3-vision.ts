// T3 · Visión, oscuridad, antorcha y lo explorado, con el Máster y tres jugadoras a la vez. Paso a paso con capturas:
// encender la visión de noche, encender la antorcha de Cenicienta, moverla, cambiar de escena y volver, recargar.
import { lanzar, cerrarActor, captura } from './arnes';
import { abrirEnMesa, fichasVisibles, errores } from './t-comun';
import type { Page } from 'playwright';

const QUIEN = ['dm', 'Blancanieves', 'Cenicienta', 'Aurora'];
const b = await lanzar();
const a = await abrirEnMesa(b, QUIEN);
const PORTA = process.env.PORTA ?? 'Blancanieves';
const dm = a.dm.page, cen = a[PORTA].page;
const log = (...x: unknown[]) => console.log('·', ...x);
const explorado = (p: Page) => p.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('mesa-explorado:')).map(([k, v]) => `${k.split(':').slice(2).map((s) => s.slice(0, 6)).join(':')}=${v ? v.split(';').length : 0}`));
async function estado(paso: string) {
  await dm.waitForTimeout(2500);
  for (const n of QUIEN) {
    const p = a[n].page;
    log(paso, n, 'escena', (await p.locator('.mesa-tv-lienzo').getAttribute('data-escena'))?.slice(0, 6), 'fichas', (await fichasVisibles(p)).join(' '), 'explorado', (await explorado(p)).join(' '));
    await captura(p, `t3-${paso}-${n}`);
  }
}
const paso = process.argv[2] ?? 'todo';

if (paso === 'todo' || paso === 'a') {
  // a) Visión encendida y de noche
  await dm.getByRole('button', { name: 'Vista del mapa' }).click();
  const sw = dm.getByRole('switch', { name: /Cada jugador ve lo que ven sus fichas/ });
  if ((await sw.getAttribute('aria-checked')) !== 'true') {
    // D-1: se elige la luz antes y se enciende ya a oscuras
    await sw.click();
    await dm.getByRole('group', { name: 'Encender con esta luz' }).getByRole('button', { name: /^Oscuridad/ }).click();
  } else await dm.getByRole('radio', { name: /^Oscuridad/ }).click();
  await dm.keyboard.press('Escape');
  await estado('a-noche');

  // b) Cenicienta se pone una antorcha en la mano y la enciende
  const mia = cen.locator(`.mf:not(.fantasma)[aria-label^="${PORTA}"]`);
  await mia.click();
  await cen.waitForTimeout(400);
  const hueco = cen.locator('.mf-luzbtn').first();
  log('hueco luz', await hueco.getAttribute('aria-label').catch(() => 'no hay'));
  await hueco.click();
  await cen.waitForTimeout(400);
  const menu = await cen.locator('[role=menu]').innerText().catch(() => '-');
  log('menú luz', menu.replace(/\n/g, ' | '));
  const antorcha = cen.getByRole('menuitem', { name: /Torch|Antorcha/i }).first();
  if (await antorcha.isVisible().catch(() => false)) {
    await antorcha.click();
    await cen.waitForTimeout(800);
    log('tras poner', await cen.locator('.mf-luzbtn').first().getAttribute('aria-label'));
    if (/apagada/.test((await cen.locator('.mf-luzbtn').first().getAttribute('aria-label')) ?? '')) {
      await cen.locator('.mf-luzbtn').first().click();
      await cen.getByRole('menuitem', { name: /^Encender/ }).click();
      await cen.waitForTimeout(800);
    }
    log('luz ahora', await cen.locator('.mf-luzbtn').first().getAttribute('aria-label'));
  }
  await cen.keyboard.press('Escape');
  await estado('b-antorcha');
}

if (paso === 'r') {
  await dm.getByRole('button', { name: 'Vista del mapa' }).click();
  await dm.getByRole('button', { name: 'Borrar lo explorado' }).click();
  await dm.getByRole('alertdialog').getByRole('button', { name: 'Borrar lo explorado' }).click();
  await dm.keyboard.press('Escape');
  await estado('r-borrado');
}

if (paso === 'volver') {
  // Blancanieves vuelve al centro (9,10) para repetir el paseo
  const mia = cen.locator(`.mf:not(.fantasma)[aria-label^="${PORTA}"]`);
  await mia.click();
  for (let i = 0; i < 6; i++) { await cen.keyboard.press('ArrowDown'); await cen.waitForTimeout(150); }
  for (let i = 0; i < 6; i++) { await cen.keyboard.press('ArrowRight'); await cen.waitForTimeout(150); }
  await cen.waitForTimeout(5000);
  await estado('volver');
}

if (paso === 'todo' || paso === 'c') {
  // c) Cenicienta camina con la antorcha hacia arriba (sala 2) y se para
  const mia = cen.locator(`.mf:not(.fantasma)[aria-label^="${PORTA}"]`);
  const bb = (await mia.boundingBox())!;
  const x = bb.x + bb.width / 2, y = bb.y + bb.height / 2;
  await cen.mouse.move(x, y); await cen.mouse.down();
  await cen.mouse.move(x, y - bb.height * 6, { steps: 12 });
  await cen.mouse.up();
  await cen.waitForTimeout(5500); // GUARDAR_TRAS_MS
  await estado('c-arriba');
  // y luego a la izquierda (sala 1)
  const bb2 = (await mia.boundingBox())!;
  await cen.mouse.move(bb2.x + bb2.width / 2, bb2.y + bb2.height / 2); await cen.mouse.down();
  await cen.mouse.move(bb2.x + bb2.width / 2 - bb2.width * 6, bb2.y + bb2.height / 2, { steps: 12 });
  await cen.mouse.up();
  await cen.waitForTimeout(5500);
  await estado('c-izquierda');
}

if (paso === 'todo' || paso === 'd') {
  // d) El Máster lleva al grupo al Castillo y luego vuelve a la Cueva: ¿se recuerda lo explorado?
  const ir = async (nombre: string) => {
    await dm.getByRole('button', { name: 'Escenas', exact: true }).click();
    await dm.getByRole('button', { name: `Opciones de ${nombre}` }).click();
    const llevar = dm.getByRole('menuitem', { name: 'Llevar al grupo aquí' });
    if (await llevar.isVisible()) await llevar.click();
    await dm.keyboard.press('Escape'); await dm.keyboard.press('Escape');
    const volver = dm.getByRole('button', { name: 'Volver con el grupo' });
    if (await volver.isVisible().catch(() => false)) await volver.click();
  };
  await ir('Castillo de Bestia');
  await estado('d-castillo');
  await ir('Cueva de Ursula');
  await estado('d-vuelta-cueva');
  // e) recargar todas
  for (const n of QUIEN) { await a[n].page.reload(); await a[n].page.locator('.mesa-riel, .bm').first().waitFor({ timeout: 30_000 }); }
  await estado('e-recarga');
}

if (paso === 'g') {
  // g) Otro dispositivo: se borra lo explorado del navegador de Blancanieves y Aurora y se recarga; debe volver de la campaña
  for (const n of ['Blancanieves', 'Aurora']) {
    const p = a[n].page;
    await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('mesa-explorado:')) localStorage.removeItem(k); });
    await p.reload(); await p.locator('.mesa-riel, .bm').first().waitFor({ timeout: 30_000 });
  }
  await estado('g-otro-dispositivo');
}

if (paso === 'todo' || paso === 'f') {
  // f) Cenicienta apaga la antorcha
  const mia = cen.locator(`.mf:not(.fantasma)[aria-label^="${PORTA}"]`);
  await mia.click();
  await cen.locator('.mf-luzbtn').first().click();
  await cen.getByRole('menuitem', { name: 'Apagar' }).click();
  await cen.keyboard.press('Escape');
  await estado('f-apagada');
}

await errores(a);
for (const x of Object.values(a)) await cerrarActor(x);
await b.close();
