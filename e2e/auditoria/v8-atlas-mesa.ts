// Auditoría visual (2026-12-26): Atlas con un mapa y una marca de nombre largo, tablero de investigación con una nota,
// y la Mesa por encima (barra, tira y ventanas) como Máster y jugadora, con capturas.
//   AUD_SB=54371 AUD_WEB=5271 AUD_DATOS=<carpeta> npx tsx e2e/auditoria/v8-atlas-mesa.ts [1920|1366]

import type { Page } from 'playwright';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { abrirActor, captura, cerrarActor, DATOS, entrar, irAMesa, lanzar, leer } from './arnes';
import { irSeccion, revisar } from './v1-recorrido';

const hallazgos: string[] = [];
const nota = (s: string) => { hallazgos.push(s); console.log('·', s); };
async function paso(nombre: string, f: () => Promise<void>, p: Page, tag: string) {
  try { await f(); } catch (e) { nota(`FALLO en «${nombre}»: ${(e as Error).message.split('\n')[0]}`); await captura(p, `v8-${tag}-fallo-${nombre.replace(/\W+/g, '_')}`).catch(() => {}); await p.keyboard.press('Escape').catch(() => {}); }
}
async function cerrarRegistro(p: Page) {
  const x = p.getByRole('button', { name: 'Ocultar el registro', exact: true });
  if (await x.isVisible().catch(() => false)) await x.click();
}

(async () => {
  const ancho = Number(process.argv[2] ?? 1920);
  const viewport = ancho === 1366 ? { width: 1366, height: 768 } : { width: 1920, height: 1080 };
  const tag = String(ancho);
  const mapa = join(DATOS, 'mapa-prueba.png');
  if (!existsSync(mapa)) execFileSync('convert', ['-size', '1600x1000', 'plasma:tan-darkgreen', mapa]);
  const browser = await lanzar();
  const codigo = leer<string>('codigo')!;
  const dm = await abrirActor(browser, 'dm', viewport);
  let p = dm.page;
  await entrar(p, codigo); await p.locator('.topbar').waitFor(); await p.waitForTimeout(1500); await cerrarRegistro(p);

  if (!process.env.SOLO_INV) await paso('atlas', async () => {
    await irSeccion(p, 'Atlas');
    if (!(await p.locator('.at-placa[aria-label="Este mapa"]').count())) {
      await p.locator('input[type="file"][accept="image/*"]').first().setInputFiles(mapa);
      await p.waitForTimeout(3000);
      const d = p.locator('[aria-modal="true"]');
      if (await d.count()) { await d.last().locator('input').first().fill('Tierras del río Grande'); await d.last().getByRole('button', { name: /Guardar|Añadir/ }).last().click(); await p.waitForTimeout(1500); }
    }
    await captura(p, `v8-${tag}-atlas-mapa`);
    const lienzo = p.locator('.at-lienzo, .atlas canvas, .at-mapa').first();
    const caja = await lienzo.boundingBox();
    if (!caja) throw new Error('no encuentro el mapa');
    await p.mouse.click(caja.x + caja.width / 2, caja.y + caja.height / 2, { button: 'right' });
    await p.waitForTimeout(500);
    await captura(p, `v8-${tag}-atlas-marca-nueva`);
    const d = p.locator('[aria-modal="true"]').last();
    await d.locator('input').first().fill('La cascada donde vive la abuela Sauce, al final del río y pasado el bosque');
    nota(`Atlas › marca nueva: ${JSON.stringify(await revisar(p, 'Atlas marca'))}`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    const pregunta = await p.getByText('¿Cerrar sin guardar?').isVisible().catch(() => false);
    nota(`Atlas › Escape con nombre escrito: ${pregunta ? 'pregunta' : 'cierra sin preguntar'}`);
    if (pregunta) await p.getByRole('button', { name: 'Seguir editando' }).click();
    await d.getByRole('button', { name: 'Guardar' }).click(); await p.waitForTimeout(800);
    await captura(p, `v8-${tag}-atlas-con-marca`);
    nota(`Atlas con marca larga: ${JSON.stringify(await revisar(p, 'Atlas con marca'))}`);
  }, p, tag);

  await paso('investigacion', async () => {
    await irSeccion(p, 'Investigación');
    await captura(p, `v8-${tag}-investigacion`);
    const primero = p.getByRole('button', { name: /Crear el primer tablero/ });
    if (await primero.isVisible().catch(() => false)) {
      await primero.click(); await p.waitForTimeout(400);
      const dt = p.locator('[aria-modal="true"]').last();
      await captura(p, `v8-${tag}-investigacion-tablero-nuevo`);
      if (await dt.count()) { await dt.locator('input').first().fill('¿Quién robó el colgante de la abuela Sauce en la orilla del río?'); await dt.getByRole('button', { name: /Crear|Guardar/ }).last().click(); await p.waitForTimeout(800); }
    }
    const nota_ = p.getByRole('button', { name: /^Nota/ }).first();
    await nota_.click(); await p.waitForTimeout(300);
    const mesa = p.locator('.inv-mesa, .inv-lienzo, [aria-label="Clavar en la mesa"]').first();
    const c = await mesa.boundingBox();
    if (c) await p.mouse.click(c.x + c.width / 2, c.y + c.height / 2);
    await p.waitForTimeout(500);
    await captura(p, `v8-${tag}-investigacion-nota`);
    const d = p.locator('[aria-modal="true"]').last();
    if (await d.count()) {
      await d.locator('input, textarea').first().fill('Pista: el colgante de Pocahontas apareció en el campamento de los colonos');
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      const pregunta = await p.getByText('¿Cerrar sin guardar?').isVisible().catch(() => false);
      nota(`Investigación › nota › Escape con texto: ${pregunta ? 'pregunta' : 'cierra sin preguntar'}`);
      if (pregunta) await p.getByRole('button', { name: 'Seguir editando' }).click();
      await d.getByRole('button', { name: /Clavar|Guardar|Poner/ }).last().click().catch(() => {}); await p.waitForTimeout(800);
    } else nota('Investigación › clic con Nota: no se abre ventana');
    await captura(p, `v8-${tag}-investigacion-con-nota`);
    nota(`Investigación: ${JSON.stringify(await revisar(p, 'Investigación'))}`);
  }, p, tag);

  if (!process.env.SOLO_INV) await paso('mesa-dm', async () => {
    await irAMesa(p); await p.waitForTimeout(3000);
    await captura(p, `v8-${tag}-mesa-dm`);
    nota(`Mesa DM: ${JSON.stringify(await revisar(p, 'Mesa DM'))}`);
    for (const t of ['Escenas', 'Criaturas', 'Más del Máster']) {
      const b = p.getByRole('button', { name: new RegExp(t) }).first();
      if (!(await b.isVisible().catch(() => false))) { nota(`Mesa DM: no veo el botón ${t}`); continue; }
      await b.click(); await p.waitForTimeout(800);
      await captura(p, `v8-${tag}-mesa-dm-${t.replace(/\s+/g, '_')}`);
      const r = await revisar(p, `Mesa › ${t}`);
      if (r.fuera.length || r.cortados.length || r.enIngles.length) nota(`Mesa › ${t}: ${JSON.stringify(r)}`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    }
  }, p, tag);
  await cerrarActor(dm);

  const b = await abrirActor(browser, 'Cenicienta', viewport);
  p = b.page;
  if (!process.env.SOLO_INV) await paso('mesa-jugadora', async () => {
    await entrar(p, codigo); await p.locator('.topbar').waitFor(); await p.waitForTimeout(1500); await cerrarRegistro(p);
    await irSeccion(p, 'Atlas');
    await captura(p, `v8-${tag}-atlas-jugadora`);
    await irAMesa(p); await p.waitForTimeout(3000);
    await captura(p, `v8-${tag}-mesa-jugadora`);
    nota(`Mesa jugadora: ${JSON.stringify(await revisar(p, 'Mesa jugadora'))}`);
  }, p, tag);
  console.log('\nRESUMEN', ancho, '\n' + hallazgos.join('\n'));
  console.log('errores consola', dm.errores.slice(0, 5), b.errores.slice(0, 5));
  await cerrarActor(b);
  await browser.close();
})();
