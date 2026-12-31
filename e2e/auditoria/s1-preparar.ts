// Sesión 1 (preparación): el Máster crea «Prueba Pocahontas» desde la pantalla y cinco jugadoras entran con el código y
// se crean su personaje con el asistente (mezcla de 2014 y 2024). Al acabar, todos cierran el navegador.
//   AUD_DATOS=<carpeta> npx tsx e2e/auditoria/s1-preparar.ts

import type { Page } from 'playwright';
import { abrirActor, captura, cerrarActor, crearCampana, entrar, guardar, guardarMedidas, lanzar, medir, type Actor } from './arnes';

export const PRINCESAS = ['Blancanieves', 'Cenicienta', 'Aurora', 'Ariel', 'Bella'];

/** Personaje rápido con «Paso a paso»: clériga humana de 2024 o artífice humano de 2014 (los recorridos de creador-completo). */
export async function crearPersonaje(p: Page, nombre: string, edicion: '2014' | '2024') {
  const cw = p.getByRole('dialog');
  const boton = (t: RegExp) => cw.locator('button:visible', { hasText: t });
  await boton(/Paso a paso/).click();
  await boton(edicion === '2024' ? /Manual del Jugador revisado/ : /Manual del Jugador\b(?! revisado)/).first().click();
  await boton(/Reglas estándar/).click();
  await boton(/^H?\s*Human/).first().waitFor({ timeout: 30_000 });
  await cw.getByRole('textbox', { name: 'Nombre' }).fill(nombre);
  if (edicion === '2024') {
    await boton(/^H?\s*Human/).first().click();
    await boton(/^Acrobacias/).first().click();
    await boton(/^Mediano$/).first().click();
    await boton(/Tough/).first().click();
    await boton(/^Trasfondo/).click();
    await boton(/House Kundarak Heir/).click();
    await boton(/Clase/).first().click();
    await boton(/^Clérigo/).click();
    await boton(/^Medicina/).click();
    await boton(/^Religión/).click();
    await boton(/Protector/).first().click();
    await boton(/Características/).first().click();
    await boton(/Matriz estándar/).click();
    await cw.locator('.cw-car', { hasText: 'Constitución' }).getByRole('button', { name: '+2' }).click();
    await cw.locator('.cw-car', { hasText: 'Inteligencia' }).getByRole('button', { name: '+1' }).click();
    await boton(/Conjuros/).first().click();
    for (let i = 0; i < 3; i++) await boton(/^\+ Elegir/).first().click();
    await boton(/^Nivel 1/).click();
    for (let i = 0; i < 4; i++) await boton(/^\+ Elegir/).first().click();
    await boton(/Equipo/).first().click();
    await boton(/Elegir esta/).nth(0).click();
    await boton(/Elegir esta/).filter({ hasText: "Thieves' Tools" }).click();
    await boton(/Confirmar el equipo/).click();
    const pend = cw.locator('.cw-pie-cuenta');
    if ((await pend.textContent())?.includes('pendiente')) { await pend.click(); await boton(/^(Sabiduría|SAB)$/).last().click(); }
  } else {
    await boton(/^H?\s*Human/).first().click();
    await boton(/^[HV]?\s*Human$/).last().click();
    await boton(/^Trasfondo/).click();
    await boton(/^C?\s*Criminal/).first().click();
    await boton(/^Juego de dados$/).click();
    await boton(/Clase/).first().click();
    await boton(/^Artífice/).click();
    await boton(/^Arcanos/).click();
    await boton(/^Historia/).click();
    await boton(/^Útiles de alquimista/).click();
    await boton(/Características/).first().click();
    await boton(/Matriz estándar/).click();
    await boton(/Conjuros/).first().click();
    for (let i = 0; i < 2; i++) await boton(/^\+ Elegir/).first().click();
    await boton(/Equipo/).first().click();
    for (let i = 0; i < 2; i++) await boton(/Greatclub/).first().click();
    await boton(/Elegir esta/).filter({ hasText: 'Leather' }).first().click().catch(() => {});
    await boton(/Confirmar el equipo/).click();
  }
  await boton(/Resumen/).first().click();
  await cw.locator('.cw-pie .btn.pri').click();
  await cw.waitFor({ state: 'hidden', timeout: 30_000 });
}

async function main() {
  const browser = await lanzar();
  const dm = await abrirActor(browser, 'dm');
  const codigo = await medir('crear campaña (UI)', () => crearCampana(dm.page, 'Prueba Pocahontas'));
  guardar('codigo', codigo);
  console.log('código', codigo);
  await dm.page.reload();
  await captura(dm.page, 's1-dm-campana-nueva');

  const jugs: Actor[] = [];
  for (const [i, nombre] of PRINCESAS.entries()) {
    const a = await abrirActor(browser, nombre);
    jugs.push(a);
    await medir(`entrar ${nombre}`, () => entrar(a.page, codigo));
    await a.page.getByRole('heading', { name: '¿Quién eres?' }).waitFor({ timeout: 20_000 });
    await a.page.getByRole('button', { name: /Crear mi personaje/ }).click();
    try {
      await medir(`crear PJ ${nombre}`, () => crearPersonaje(a.page, nombre, i % 2 ? '2014' : '2024'));
    } catch (e) {
      await captura(a.page, `s1-fallo-creador-${nombre}`);
      throw e;
    }
    await captura(a.page, `s1-${nombre}-tras-crear`);
  }
  // ¿El Máster ve a las cinco?
  await dm.page.waitForTimeout(3000);
  const texto = await dm.page.locator('body').innerText();
  console.log('DM ve:', PRINCESAS.map((n) => `${n}:${texto.includes(n)}`).join(' '));
  await captura(dm.page, 's1-dm-con-cinco');
  for (const a of [dm, ...jugs]) console.log(a.nombre, 'errores', a.errores.length, a.errores.slice(0, 3));
  guardarMedidas('s1-preparar');
  for (const a of [dm, ...jugs]) await cerrarActor(a);
  await browser.close();
}

if (process.argv[1]?.endsWith('s1-preparar.ts')) main().catch((e) => { console.error(e); process.exit(1); });
