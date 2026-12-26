// Auditoría visual (2026-12-26), tercera pasada: editores que se cierran con Escape (criatura, persona conocida), y lo
// que ve una jugadora: ajustes que no puede tocar, chat, ficha con nombre largo, buscador, recarga.
//   AUD_SB=54371 AUD_WEB=5271 AUD_DATOS=<carpeta> npx tsx e2e/auditoria/v3-jugadora.ts [1920|1366]

import type { Page } from 'playwright';
import { abrirActor, captura, cerrarActor, entrar, lanzar, leer } from './arnes';
import { irSeccion, revisar } from './v1-recorrido';

const hallazgos: string[] = [];
const nota = (s: string) => { hallazgos.push(s); console.log('·', s); };
async function paso(nombre: string, f: () => Promise<void>, p: Page, tag: string) {
  try { await f(); } catch (e) { nota(`FALLO en «${nombre}»: ${(e as Error).message.split('\n')[0]}`); await captura(p, `v3-${tag}-fallo-${nombre.replace(/\W+/g, '_')}`).catch(() => {}); await p.keyboard.press('Escape').catch(() => {}); }
}

/** Escribe en el primer campo de la ventana, pulsa Escape y dice qué pasó. */
async function escapeConTexto(p: Page, texto: string) {
  const d = p.locator('[aria-modal="true"]').last();
  await d.waitFor({ timeout: 5000 });
  await d.locator('input:not([type]), input[type="text"]').first().fill(texto);
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  const pregunta = await p.getByText('¿Cerrar sin guardar?').isVisible().catch(() => false);
  if (pregunta) { await p.getByRole('button', { name: 'Cerrar sin guardar' }).click(); return 'pregunta antes de cerrar'; }
  if (await d.isVisible().catch(() => false)) { await p.keyboard.press('Escape'); return 'no se cierra'; }
  return 'SE CIERRA Y PIERDE lo escrito sin preguntar';
}

/** El registro se recuerda abierto entre recargas y tapa la cabecera de las pantallas: se cierra para empezar. */
async function cerrarRegistro(p: Page) {
  const x = p.getByRole('button', { name: 'Ocultar el registro', exact: true });
  if (await x.isVisible().catch(() => false)) await x.click();
}

async function main() {
  const ancho = Number(process.argv[2] ?? 1920);
  const viewport = ancho === 1366 ? { width: 1366, height: 768 } : { width: 1920, height: 1080 };
  const tag = String(ancho);
  const browser = await lanzar();
  const codigo = leer<string>('codigo')!;
  const dm = await abrirActor(browser, 'dm', viewport);
  let p = dm.page;
  await entrar(p, codigo); await p.locator('.topbar').waitFor({ timeout: 30_000 }); await p.waitForTimeout(1500); await cerrarRegistro(p);

  await paso('bestiario-escape', async () => {
    await irSeccion(p, 'Bestiario');
    await p.getByRole('button', { name: /Apuntar criatura|Apuntar la primera/ }).first().click();
    await p.waitForTimeout(400);
    await captura(p, `v3-${tag}-bestiario-editor`);
    nota(`Bestiario › Apuntar criatura › Escape con nombre escrito: ${await escapeConTexto(p, 'Meeko el mapache')}`);
    await p.getByRole('button', { name: /Apuntar criatura|Apuntar la primera/ }).first().click();
    await p.locator('[aria-modal="true"]').last().locator('input:not([type]), input[type="text"]').first().fill('Meeko');
    await p.locator('[aria-modal="true"] .velo, .velo').last().click({ position: { x: 5, y: 5 }, force: true }); await p.waitForTimeout(400);
    nota(`Bestiario › clic en el velo con nombre escrito: ${(await p.getByText('¿Cerrar sin guardar?').isVisible().catch(() => false)) ? 'pregunta' : (await p.locator('[aria-modal="true"]').count()) ? 'no cierra' : 'CIERRA Y PIERDE'}`);
    if (await p.getByText('¿Cerrar sin guardar?').isVisible().catch(() => false)) await p.getByRole('button', { name: 'Cerrar sin guardar' }).click();
    while (await p.locator('[aria-modal="true"]').count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(200); }
  }, p, tag);

  await paso('conocidos-escape', async () => {
    await irSeccion(p, 'Personajes conocidos');
    await p.getByRole('button', { name: /Apuntar a alguien|Apuntar al primero/ }).first().click();
    await p.waitForTimeout(400);
    nota(`Conocidos › Apuntar a alguien › Escape: ${await escapeConTexto(p, 'Abuela Sauce')}`);
  }, p, tag);

  await paso('atlas-vacio', async () => {
    await irSeccion(p, 'Atlas');
    await captura(p, `v3-${tag}-atlas-dm`);
  }, p, tag);
  await cerrarActor(dm);

  // ── Jugadora ──
  const b = await abrirActor(browser, 'Blancanieves', viewport);
  p = b.page;
  await entrar(p, codigo); await p.locator('.topbar').waitFor({ timeout: 30_000 }); await p.waitForTimeout(1500); await cerrarRegistro(p);

  await paso('jugadora-ajustes-reglas', async () => {
    await p.getByRole('button', { name: /^Ajustes/ }).click();
    await p.locator('.config-panel button', { hasText: 'Configuración de la partida' }).click();
    await p.waitForTimeout(300);
    const antes = await p.locator('.rm-op.on').first().innerText();
    const otra = p.locator('.rm-op:not(.on)').first();
    await otra.click({ force: true }); await p.waitForTimeout(400);
    const despues = await p.locator('.rm-op.on').first().innerText();
    const explica = await p.evaluate(() => document.querySelector('.config-panel')?.textContent?.match(/Solo el (DM|Máster)[^.]*\./)?.[0] ?? '');
    nota(`Jugadora › Reglas de la partida › clic en otra opción: ${antes === despues ? 'no cambia' : 'CAMBIA'}; explicación visible: «${explica}»`);
    await captura(p, `v3-${tag}-jugadora-reglas`);
    await p.keyboard.press('Escape');
  }, p, tag);

  await paso('jugadora-registro', async () => {
    await p.locator('.top-seccion').click();
    await p.keyboard.press('e'); await p.waitForTimeout(400);
    await p.keyboard.type('Hola desde el bosque'); await p.keyboard.press('Enter');
    await p.waitForTimeout(800);
    await p.reload(); await p.locator('.topbar').waitFor(); await p.waitForTimeout(1500);
    await p.locator('.top-seccion').click();
    if (!(await p.getByRole('button', { name: 'Ocultar el registro', exact: true }).isVisible().catch(() => false))) await p.keyboard.press('r');
    await p.waitForTimeout(600);
    const ve = await p.getByText('Hola desde el bosque').count();
    const largo = await p.getByText(/Supercalifragil/).count();
    nota(`Jugadora › registro tras recargar: su mensaje ${ve ? 'sigue' : 'NO está'}; ve el del Máster: ${largo ? 'sí' : 'no'}`);
    await captura(p, `v3-${tag}-jugadora-registro`);
  }, p, tag);

  await paso('jugadora-nombre-largo', async () => {
    await p.keyboard.press('Escape');
    await irSeccion(p, 'Individual');
    await p.getByRole('button', { name: /Editar la ficha/ }).first().click();
    await p.waitForTimeout(600);
    const d = p.locator('[aria-modal="true"]').last();
    const nombre = d.getByRole('textbox', { name: /Nombre/ }).first();
    await nombre.fill('Blancanieves de los Siete Enanitos y del Bosque Encantado del Reino');
    await d.getByRole('button', { name: /Guardar ficha/ }).click();
    await p.waitForTimeout(800);
    await captura(p, `v3-${tag}-jugadora-ficha-larga`);
    const r = await revisar(p, 'Ficha con nombre largo');
    nota(`Ficha con nombre largo: ${JSON.stringify(r)}`);
    await irSeccion(p, 'Grupal');
    await captura(p, `v3-${tag}-grupal-nombre-largo`);
    nota(`Grupal con nombre largo: ${JSON.stringify(await revisar(p, 'Grupal nombre largo'))}`);
    await irSeccion(p, 'Estadísticas');
    await captura(p, `v3-${tag}-estadisticas-nombre-largo`);
  }, p, tag);

  console.log('\nRESUMEN', ancho, '\n' + hallazgos.join('\n'));
  console.log('errores consola', dm.errores.slice(0, 5), b.errores.slice(0, 5));
  await cerrarActor(b);
  await browser.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
