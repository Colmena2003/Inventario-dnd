// Sesiones 2 y 3 sobre «Prueba Pocahontas» (creada por s1-preparar): cada persona vuelve a abrir su navegador con su
// sesión guardada. Mira qué recupera cada una, la sincronía de mensajes y tiradas, una recarga en mitad, una
// desconexión con un mensaje escrito sin red, una jugadora que vuelve desde otro navegador (pide su personaje y el
// Máster se lo da) y el cierre.
//   AUD_DATOS=<carpeta> npx tsx e2e/auditoria/s23-continuidad.ts 2|3

import type { Page } from 'playwright';
import { abrirActor, captura, cerrarActor, esperarMs, irAMesa, lanzar, leer, WEB, type Actor } from './arnes';
import { PRINCESAS } from './s1-preparar';

const hallazgos: string[] = [];
const ok = (cond: boolean, que: string) => { console.log(cond ? '  ✔' : '  ✘', que); if (!cond) hallazgos.push(que); };

const registro = (p: Page) => p.getByRole('complementary', { name: 'Registro de partida' });
async function abrirRegistro(p: Page) {
  const b = p.getByRole('button', { name: 'Abrir el registro de partida' });
  // Empieza cerrado al cargar: se espera al botón o al registro ya abierto
  await b.or(registro(p)).first().waitFor({ timeout: 20_000 });
  if (await b.isVisible().catch(() => false)) await b.click();
  await registro(p).waitFor({ timeout: 15_000 });
}
async function escribir(p: Page, texto: string) {
  const caja = registro(p).getByLabel(/^Mensaje/);
  await caja.fill(texto);
  await caja.press('Enter');
}
const veTexto = (p: Page, t: string) => p.locator('body').innerText().then((x) => x.includes(t));

async function volver(browser: import('playwright').Browser, nombre: string, codigo: string): Promise<Actor> {
  const a = await abrirActor(browser, nombre);
  a.page.on('dialog', (d) => { void d.accept(); });
  await a.page.goto(`${WEB}/?party=${codigo}`);
  await a.page.keyboard.press('Space'); // salta la presentación
  // Como una persona: pulsa su campaña en la pantalla de inicio
  await a.page.locator('.camp-carta', { hasText: 'Prueba Pocahontas' }).first().click({ timeout: 20_000 });
  await a.page.locator('.camp-carta').first().waitFor({ state: 'hidden', timeout: 20_000 }).catch(() => {});
  return a;
}

async function main() {
  const sesion = process.argv[2] ?? '2';
  const codigo = leer<string>('codigo')!;
  const browser = await lanzar();
  console.log(`Sesión ${sesion} — campaña ${codigo}`);

  const dm = await volver(browser, 'dm', codigo);
  const jugs: Actor[] = [];
  for (const n of PRINCESAS) jugs.push(await volver(browser, n, codigo));

  // 1) Qué recupera cada una al volver a abrir el navegador
  await dm.page.waitForTimeout(4000);
  ok(!(await dm.page.getByRole('heading', { name: '¿Quién eres?' }).isVisible()), 'el Máster entra directo, sin «¿Quién eres?»');
  const textoDm = await dm.page.locator('body').innerText();
  ok(PRINCESAS.every((n) => textoDm.includes(n)), 'el Máster ve a las cinco personajes');
  for (const j of jugs) {
    const pide = await j.page.getByRole('heading', { name: '¿Quién eres?' }).isVisible();
    ok(!pide, `${j.nombre} entra directa con su personaje`);
    ok(await veTexto(j.page, j.nombre), `${j.nombre} ve su nombre`);
  }
  // Mensajes de la sesión anterior
  await abrirRegistro(dm.page);
  if (sesion === '3') {
    for (const t of ['Sesión 2: el Máster saluda', 'Sesión 2: Ariel responde']) ok((await esperarMs(dm.page, () => veTexto(dm.page, t), 10_000)) >= 0, `sigue en el registro: «${t}»`);
    await abrirRegistro(jugs[3].page);
    ok((await esperarMs(jugs[3].page, () => veTexto(jugs[3].page, 'Sesión 2: el Máster saluda'), 10_000)) >= 0, 'Ariel sigue viendo el mensaje del Máster de la sesión 2');
    ok(await veTexto(dm.page, 'Escrito sin red por Cenicienta'), 'el mensaje que Cenicienta escribió sin red llegó y se guardó');
  }

  // 2) Mensajes cruzados y cuánto tardan
  const saludo = `Sesión ${sesion}: el Máster saluda`;
  await escribir(dm.page, saludo);
  for (const j of jugs) await abrirRegistro(j.page);
  const tiempos = await Promise.all(jugs.map((j) => esperarMs(j.page, () => veTexto(j.page, saludo))));
  ok(tiempos.every((t) => t >= 0), `las cinco ven el saludo (ms: ${tiempos.join(', ')})`);
  const resp = `Sesión ${sesion}: Ariel responde`;
  await escribir(jugs[3].page, resp);
  ok((await esperarMs(dm.page, () => veTexto(dm.page, resp))) >= 0, 'el Máster ve la respuesta de Ariel');

  // 3) Todas a la vez escriben
  await Promise.all(jugs.map((j) => escribir(j.page, `A la vez ${sesion} ${j.nombre}`)));
  const todas = await esperarMs(dm.page, async () => { const t = await dm.page.locator('body').innerText(); return jugs.every((j) => t.includes(`A la vez ${sesion} ${j.nombre}`)); });
  ok(todas >= 0, `los cinco mensajes simultáneos llegan al Máster (${todas} ms)`);

  // 4) Todas a la Mesa y recarga de una jugadora en mitad
  for (const a of [dm, ...jugs]) await irAMesa(a.page).catch((e) => ok(false, `${a.nombre} no abre la Mesa: ${String(e).slice(0, 80)}`));
  await captura(dm.page, `s${sesion}-dm-mesa`);
  await captura(jugs[0].page, `s${sesion}-blancanieves-mesa`);
  await jugs[1].page.reload();
  await jugs[1].page.locator('.bm').first().waitFor({ timeout: 30_000 }).then(() => ok(true, 'Cenicienta recarga y vuelve a la Mesa'), () => ok(false, 'Cenicienta recarga y vuelve a la Mesa'));

  if (sesion === '2') {
    // 5) Desconexión: Cenicienta escribe sin red y vuelve
    await irACofreYRegistro(jugs[1].page);
    await jugs[1].ctx.setOffline(true);
    await escribir(jugs[1].page, 'Escrito sin red por Cenicienta').catch(() => {});
    await jugs[1].page.waitForTimeout(3000);
    const avisos = await jugs[1].page.locator('body').innerText();
    console.log('  · sin red, Cenicienta ve:', /sin conexión|sin red|reconect|no se ha guardado|pendiente/i.exec(avisos)?.[0] ?? '(ningún aviso)');
    await jugs[1].ctx.setOffline(false);
    const llega = await esperarMs(dm.page, () => veTexto(dm.page, 'Escrito sin red por Cenicienta'), 30_000);
    ok(llega >= 0, `el mensaje escrito sin red llega al Máster al volver la red (${llega} ms)`);
    await captura(jugs[1].page, 's2-cenicienta-tras-red');
  }

  if (sesion === '3') {
    // 6) Bella vuelve desde otro navegador (sin su sesión): pide su personaje y el Máster se lo da
    await cerrarActor(jugs[4]);
    const bella2 = await abrirActor(browser, `Bella-otro-pc-${Date.now()}`);
    bella2.page.on('dialog', (d) => { void d.accept(); });
    await bella2.page.goto(`${WEB}/?party=${codigo}`);
    await bella2.page.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
    await bella2.page.getByRole('heading', { name: '¿Quién eres?' }).waitFor({ timeout: 20_000 });
    await bella2.page.getByRole('dialog').getByRole('button', { name: /Bella/ }).click();
    await bella2.page.waitForTimeout(2000);
    await captura(bella2.page, 's3-bella-otro-pc-pide');
    const txt = await bella2.page.locator('body').innerText();
    console.log('  · Bella en otro navegador ve:', txt.match(/(petición|pedido|esperando|Retirar la petición)[^\n]*/i)?.[0] ?? txt.slice(0, 200).replace(/\n/g, ' | '));
    await captura(dm.page, 's3-dm-peticion-bella');
    const dmTxt = await dm.page.locator('body').innerText();
    console.log('  · el Máster ve:', dmTxt.match(/[^\n]*Bella[^\n]*(pide|quiere|petición)[^\n]*/i)?.[0] ?? '(sin aviso visible de la petición)');
    await dm.page.getByRole('button', { name: 'Aceptar', exact: true }).first().click({ timeout: 15_000 }).then(() => ok(true, 'el Máster acepta la petición de Bella'), () => ok(false, 'el Máster no encuentra «Aceptar» para la petición de Bella'));
    const llega = await esperarMs(bella2.page, async () => !(await bella2.page.getByRole('heading', { name: '¿Quién eres?' }).isVisible()) && (await bella2.page.locator('body').innerText()).includes('Bella'), 20_000);
    ok(llega >= 0, `Bella (otro navegador) pasa a llevar su personaje (${llega} ms)`);
    await irAMesa(bella2.page).then(() => ok(true, 'Bella (otro navegador) abre la Mesa'), () => ok(false, 'Bella (otro navegador) no abre la Mesa'));
    await captura(bella2.page, 's3-bella-otro-pc-aceptada');
    jugs[4] = bella2;
  }

  console.log('Errores de consola:', [dm, ...jugs].map((a) => `${a.nombre}:${a.errores.length}`).join(' '));
  console.log([...new Set([dm, ...jugs].flatMap((a) => a.errores))].slice(0, 6));
  // 7) Cierre de la sesión: todas cierran el navegador
  for (const a of [dm, ...jugs]) await cerrarActor(a).catch(() => {});
  await browser.close();
  console.log(hallazgos.length ? `FALLOS:\n- ${hallazgos.join('\n- ')}` : 'Todo bien');
}

async function irACofreYRegistro(p: Page) {
  await p.evaluate(() => { location.hash = ''; });
  await abrirRegistro(p);
}

main().catch((e) => { console.error(e); process.exit(1); });
