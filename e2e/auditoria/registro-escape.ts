// El registro: Escape lo cierra con el foco dentro (también escribiendo), con un menú suyo abierto cierra solo el menú,
// y al recargar empieza cerrado. Máster y jugadora, en el Cofre y en la Mesa.
import { execFileSync } from 'node:child_process';
import type { Page } from 'playwright';
import { abrirActor, lanzar, WEB } from './arnes';

const b = await lanzar();
const ok = (c: boolean, q: string) => console.log(c ? '  ✔' : '  ✘', q);
const nuevo = async (n: string) => { const a = await abrirActor(b, `reg-${n}-${Date.now()}`); await a.ctx.addInitScript(() => { try { sessionStorage.setItem('cofre:intro-vista', '1'); } catch { /* */ } }); return a; };
const dm = await nuevo('dm'); const jug = await nuevo('jug');
await dm.page.goto(WEB + '/');
const elegir = dm.page.waitForEvent('filechooser');
await dm.page.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
await (await elegir).setFiles({ name: 'r.json', mimeType: 'application/json', buffer: Buffer.from(execFileSync('npx', ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20 })) });
await dm.page.waitForURL(/party=/); const codigo = new URL(dm.page.url()).searchParams.get('party');
await dm.page.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
await jug.page.goto(`${WEB}/?party=${codigo}`);
await jug.page.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
await jug.page.getByRole('dialog').getByRole('button', { name: /Blancanieves/ }).click();
await jug.page.getByRole('heading', { name: '¿Quién eres?' }).waitFor({ state: 'hidden' });

const panel = (p: Page) => p.getByRole('complementary', { name: 'Registro de partida' });
async function probar(p: Page, quien: string, donde: string) {
  await p.getByRole('button', { name: 'Abrir el registro de partida' }).click();
  await panel(p).waitFor();
  await panel(p).getByLabel(/^Mensaje/).click(); await p.keyboard.type('hola');
  await p.keyboard.press('Escape');
  ok(!(await panel(p).isVisible()), `${quien} (${donde}): Escape escribiendo cierra el registro`);
  ok(await p.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Abrir el registro de partida'), `${quien} (${donde}): el foco vuelve a la pestaña del registro`);
  await p.getByRole('button', { name: 'Abrir el registro de partida' }).click();
  if (quien === 'Máster') {
    await panel(p).getByRole('button', { name: 'Opciones del registro' }).click();
    await p.getByRole('menu').waitFor();
    await p.keyboard.press('Escape');
    ok(await panel(p).isVisible() && !(await p.getByRole('menu').isVisible().catch(() => false)), `${quien} (${donde}): con el menú abierto, Escape cierra solo el menú`);
    await p.keyboard.press('Escape');
    ok(!(await panel(p).isVisible()), `${quien} (${donde}): un segundo Escape cierra el registro`);
    await p.getByRole('button', { name: 'Abrir el registro de partida' }).click();
  }
  await p.reload();
  await p.getByRole('button', { name: 'Abrir el registro de partida' }).waitFor({ timeout: 30_000 });
  ok(!(await panel(p).isVisible()), `${quien} (${donde}): tras recargar con el registro abierto, empieza cerrado`);
}
await probar(dm.page, 'Máster', 'Cofre'); await probar(jug.page, 'jugadora', 'Cofre');
for (const p of [dm.page, jug.page]) { await p.evaluate(() => { location.hash = 'mesa'; }); await p.locator('.bm').first().waitFor({ timeout: 30_000 }); }
await probar(dm.page, 'Máster', 'Mesa'); await probar(jug.page, 'jugadora', 'Mesa');
console.log('errores', [...new Set([...dm.errores, ...jug.errores])]);
await b.close();
