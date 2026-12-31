// Auditoría visual (2026-12-26), segunda pasada: acciones del área con camino normal, cancelación, clics repetidos y
// recarga. Nombres muy largos en objetos, notas y mensajes. Cada paso va aparte: si uno falla, se apunta y se sigue.
//   AUD_SB=54371 AUD_WEB=5271 AUD_DATOS=<carpeta> npx tsx e2e/auditoria/v2-interaccion.ts [1920|1366]

import type { Page } from 'playwright';
import { abrirActor, captura, cerrarActor, entrar, lanzar, leer } from './arnes';
import { irSeccion, revisar } from './v1-recorrido';

const LARGO_OBJ = 'Espada larga de la Princesa Pocahontas que canta con todos los colores del viento y brilla en la oscuridad';
const LARGO_DOC = 'Crónica interminable del viaje por el río Grande hasta la cascada donde vive la abuela Sauce y sus secretos';
const PALABRA = 'Supercalifragilisticoespialidosoyunpocomásdetextosinespaciosquenodebesalirsedelpanel';

const hallazgos: string[] = [];
const nota = (s: string) => { hallazgos.push(s); console.log('·', s); };

async function paso(nombre: string, f: () => Promise<void>, p: Page, tag: string) {
  try { await f(); } catch (e) { nota(`FALLO en «${nombre}»: ${(e as Error).message.split('\n')[0]}`); await captura(p, `v2-${tag}-fallo-${nombre.replace(/\W+/g, '_')}`).catch(() => {}); await p.keyboard.press('Escape').catch(() => {}); }
}

/** ¿El foco se queda dentro de la ventana al pulsar Tab muchas veces? */
async function focoAtrapado(p: Page, sel: string) {
  let fuera = 0;
  for (let i = 0; i < 40; i++) {
    await p.keyboard.press('Tab');
    if (!(await p.evaluate((s) => !!document.activeElement?.closest(s), sel))) fuera++;
  }
  return fuera;
}

async function main() {
  const ancho = Number(process.argv[2] ?? 1920);
  const viewport = ancho === 1366 ? { width: 1366, height: 768 } : { width: 1920, height: 1080 };
  const tag = String(ancho);
  const browser = await lanzar();
  const dm = await abrirActor(browser, 'dm', viewport);
  const p = dm.page;
  const codigo = leer<string>('codigo')!;
  await entrar(p, codigo);
  await p.locator('.topbar').waitFor({ timeout: 30_000 });
  await p.waitForTimeout(2000);

  await paso('bestiario-escape-pierde', async () => {
    await irSeccion(p, 'Bestiario');
    await p.getByRole('button', { name: /Apuntar criatura|Apuntar la primera/ }).first().click();
    await p.waitForTimeout(500);
    const d = p.locator('[aria-modal="true"]').last();
    await d.getByRole('textbox').first().fill('Meeko el mapache');
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    const pregunta = await p.getByText('¿Cerrar sin guardar?').isVisible().catch(() => false);
    const sigue = await p.locator('input[value="Meeko el mapache"]').isVisible().catch(() => false);
    nota(`Bestiario › Nueva criatura › Escape con nombre escrito: ${pregunta ? 'pregunta antes de cerrar' : sigue ? 'no cierra' : 'CIERRA Y PIERDE lo escrito sin preguntar'}`);
    await captura(p, `v2-${tag}-bestiario-escape`);
    if (pregunta) { await p.getByRole('button', { name: 'Cerrar sin guardar' }).click(); }
    if (await p.locator('[aria-modal="true"]').count()) await p.keyboard.press('Escape');
  }, p, tag);

  await paso('diario-nota-larga', async () => {
    await irSeccion(p, 'Diario');
    await p.getByRole('button', { name: /Nuevo documento|Escribir el primero/ }).first().click();
    await p.locator('.di-editor input[type="text"]').first().fill(LARGO_DOC);
    await p.locator('.di-editor textarea').last().fill(`${PALABRA}\nSegunda línea del documento.`);
    // Cancelar con texto: ¿pregunta?
    await p.locator('.di-editor').getByRole('button', { name: 'Cancelar' }).click(); await p.waitForTimeout(300);
    const pregunta = await p.getByText('¿Cerrar sin guardar?').isVisible().catch(() => false);
    nota(`Diario › Cancelar con texto escrito: ${pregunta ? 'pregunta' : 'descarta sin preguntar'}`);
    if (pregunta) await p.getByRole('button', { name: 'Seguir editando' }).click();
    else {
      await p.getByRole('button', { name: /Nuevo documento|Escribir el primero/ }).first().click();
      await p.locator('.di-editor input[type="text"]').first().fill(LARGO_DOC);
      await p.locator('.di-editor textarea').last().fill(`${PALABRA}\nSegunda línea del documento.`);
    }
    const g = p.locator('.di-editor').getByRole('button', { name: 'Guardar' });
    await g.click(); await g.click({ timeout: 800 }).catch(() => {});
    await p.waitForTimeout(800);
    const n = await p.locator('.di-lista button, .di-item, [class*="di-doc"]').filter({ hasText: 'Crónica interminable' }).count();
    nota(`Diario › Guardar (doble clic): ${n} entrada(s) en la lista con ese título`);
    await captura(p, `v2-${tag}-diario-largo`);
    const r = await revisar(p, 'Diario con título largo');
    if (r.fuera.length || r.cortados.length) nota(`Diario largo: ${JSON.stringify(r)}`);
    const desborde = await p.evaluate(() => [...document.querySelectorAll('.diario *, [class^="di-"] *')].filter((e) => e.scrollWidth > e.clientWidth + 4 && getComputedStyle(e).overflowX === 'visible' && e.getBoundingClientRect().right > (e.parentElement?.getBoundingClientRect().right ?? 1e9) + 4).map((e) => `${e.tagName}.${e.className}`).slice(0, 5));
    if (desborde.length) nota(`Diario: se sale de su caja: ${desborde.join(', ')}`);
    await p.reload(); await p.locator('.topbar').waitFor(); await p.waitForTimeout(1500);
    await irSeccion(p, 'Diario');
    nota(`Diario tras recargar: ${(await p.getByText('Crónica interminable').count()) ? 'sigue' : 'SE HA PERDIDO'}`);
  }, p, tag);

  await paso('objeto-nombre-largo', async () => {
    await irSeccion(p, 'Grupal');
    await p.locator('.alijo button[aria-label*="ñadir"], [class*="alijo"] button[title*="ñadir"]').first().click();
    await p.waitForTimeout(500);
    await captura(p, `v2-${tag}-anadir-objeto`);
    const d = p.locator('[aria-modal="true"]').last();
    // Primer tipo que salga
    await d.locator('button').filter({ hasText: /Arma|Objeto|Varios/ }).first().click();
    await p.waitForTimeout(400);
    await d.getByRole('textbox').first().fill(LARGO_OBJ);
    await captura(p, `v2-${tag}-editor-objeto-largo`);
    const r0 = await revisar(p, 'Editor de objeto con nombre largo');
    if (r0.fuera.length || r0.cortados.length) nota(`Editor objeto: ${JSON.stringify(r0)}`);
    await d.getByRole('button', { name: /Crear objeto|Guardar/ }).last().click();
    await p.waitForTimeout(800);
    await captura(p, `v2-${tag}-alijo-objeto-largo`);
    const celda = p.locator('[data-id], .celda, .obj').filter({ has: p.locator(`[aria-label*="Espada larga de la Princesa"], [title*="Espada larga de la Princesa"]`) }).first();
    const hay = await p.locator(`[aria-label*="Espada larga de la Princesa"], [title*="Espada larga de la Princesa"]`).count();
    nota(`Objeto largo en el alijo: ${hay ? 'se ve' : 'NO aparece (o sin etiqueta accesible)'}`);
    if (hay) {
      await p.locator(`[aria-label*="Espada larga de la Princesa"], [title*="Espada larga de la Princesa"]`).first().hover();
      await p.waitForTimeout(900);
      await captura(p, `v2-${tag}-tooltip-objeto-largo`);
      const r = await revisar(p, 'Tooltip objeto largo');
      if (r.fuera.length || r.cortados.length) nota(`Tooltip: ${JSON.stringify(r)}`);
      void celda;
      await p.locator(`[aria-label*="Espada larga de la Princesa"], [title*="Espada larga de la Princesa"]`).first().click({ button: 'right' });
      await p.waitForTimeout(400);
      await captura(p, `v2-${tag}-menu-objeto-largo`);
      const r2 = await revisar(p, 'Menú contextual objeto largo');
      if (r2.fuera.length || r2.cortados.length) nota(`Menú contextual: ${JSON.stringify(r2)}`);
      await p.keyboard.press('Escape');
    }
    await irSeccion(p, 'Biblioteca');
    await p.getByRole('button', { name: 'Tabla' }).click().catch(() => {});
    await p.getByRole('button', { name: 'Las dos' }).click().catch(() => {});
    await p.waitForTimeout(500);
    await captura(p, `v2-${tag}-biblioteca-largo`);
  }, p, tag);

  await paso('atajos-foco', async () => {
    await irSeccion(p, 'Grupal');
    await p.locator('.top-seccion').click();
    await p.keyboard.press('?'); await p.waitForTimeout(300);
    const fuera = await focoAtrapado(p, '[aria-modal="true"]');
    nota(`Atajos (?): Tab sale de la ventana ${fuera}/40 veces`);
    await p.keyboard.press('Escape');
    await p.locator('button.sync').click(); await p.waitForTimeout(300);
    nota(`Invitar: Tab sale de la ventana ${await focoAtrapado(p, '[aria-modal="true"]')}/40 veces`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    const foco = await p.evaluate(() => document.activeElement?.className ?? '');
    nota(`Invitar: tras Escape el foco vuelve a «${foco}»`);
  }, p, tag);

  await paso('chat-largo', async () => {
    await p.keyboard.press('Escape');
    await p.locator('.top-seccion').click();
    await p.keyboard.press('e'); await p.waitForTimeout(400);
    await p.keyboard.type(`Mensaje con palabra larguísima ${PALABRA}`);
    await p.keyboard.press('Enter'); await p.keyboard.press('Enter');
    await p.keyboard.type('/r 1d20+5'); await p.keyboard.press('Enter');
    await p.waitForTimeout(1500);
    await captura(p, `v2-${tag}-chat-largo`);
    const ancho = await p.evaluate(() => { const a = document.querySelector('aside, .pchat, [class*="chat"]'); const r = a?.getBoundingClientRect(); return r ? [r.left, r.right, a!.scrollWidth, a!.clientWidth] : null; });
    nota(`Registro con palabra larga: caja ${JSON.stringify(ancho)}`);
    const desborde = await p.evaluate(() => [...document.querySelectorAll('[class*="chat"] *, [class*="reg-"] *')].filter((e) => e.scrollWidth > e.clientWidth + 4 && /visible/.test(getComputedStyle(e).overflowX) && e.textContent?.includes('Supercali')).map((e) => `${e.tagName}.${e.className} ${e.scrollWidth}>${e.clientWidth}`).slice(0, 5));
    if (desborde.length) nota(`Registro: la palabra larga se sale: ${desborde.join(', ')}`);
  }, p, tag);

  console.log('\nRESUMEN', ancho, '\n' + hallazgos.join('\n'));
  console.log('errores consola', dm.errores.slice(0, 8));
  await cerrarActor(dm);
  await browser.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
