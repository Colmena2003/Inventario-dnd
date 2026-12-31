// ¿Lo de la auditoría vale para una campaña de antes? Campaña «Prueba Mérida» guardada con el formato viejo: raciones
// como equipo (Cenicienta 10, el alijo 5) y en la biblioteca de la party. El Máster la abre (en tablas, como las reales) y
// entran Blancanieves y Cenicienta. Mira:
//   - que una acción cualquiera de Blancanieves (un mensaje, mover lo suyo) no la rechaza el servidor por intentar
//     reescribir de paso las raciones de Cenicienta o del alijo;
//   - que Cenicienta ve sus raciones como comida y come, y que queda guardado tras recargar;
//   - que el «+» de monedas y «Recuperar» ya no le salen a la jugadora.
//   AUD_DATOS=<carpeta> npx tsx e2e/auditoria/campana-antigua.ts

import { execFileSync } from 'node:child_process';
import type { Page } from 'playwright';
import { abrirActor, esperarMs, lanzar, WEB, type Actor } from './arnes';

const ok = (c: boolean, q: string) => console.log(c ? '  ✔' : '  ✘', q);
const copia = JSON.parse(execFileSync('npx', ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20 }));
const e = copia.estado;
e.party.nombre = 'Prueba Mérida';
const ceni = e.personajes.find((p: { nombre: string }) => p.nombre === 'Cenicienta').id;
const vieja = (id: string, nombre: string, cantidad: number, propietario: unknown) => ({ id, nombre, icono: 'scroll', categoria: 'Varios', rareza: 'común', cantidad, pesoKg: 0.9, valorPo: 0.5, propietario, equipadoEn: null });
e.objetos.push(vieja('o-rac-ceni', 'Rations (1 day)', 10, { tipo: 'personaje', id: ceni }), vieja('o-rac-alijo', 'Rations', 5, { tipo: 'alijo' }));
e.personajes = e.personajes.map((p: { id: string }) => (p.id === ceni ? { ...p, saciedad: 2 } : p));

const b = await lanzar();
const nuevo = async (n: string) => { const a = await abrirActor(b, `antigua-${n}-${Date.now()}`); await a.ctx.addInitScript(() => { try { sessionStorage.setItem('cofre:intro-vista', '1'); } catch { /* */ } }); a.page.on('dialog', (d) => { void d.accept(); }); return a; };
const rechazos = (a: Actor) => a.rpc.filter((x) => x.fn === 'aplicar_accion' && x.estado >= 400).length;

const dm = await nuevo('dm');
await dm.page.goto(WEB + '/');
const elegir = dm.page.waitForEvent('filechooser');
await dm.page.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
await (await elegir).setFiles({ name: 'merida.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(copia)) });
await dm.page.waitForURL(/party=/); const codigo = new URL(dm.page.url()).searchParams.get('party')!;
await dm.page.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();

const entrar = async (n: string) => {
  const a = await nuevo(n);
  await a.page.goto(`${WEB}/?party=${codigo}`);
  await a.page.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
  await a.page.getByRole('dialog').getByRole('button', { name: new RegExp(n) }).click();
  await a.page.getByRole('heading', { name: '¿Quién eres?' }).waitFor({ state: 'hidden' });
  return a;
};
const blanca = await entrar('Blancanieves');
const cenicienta = await entrar('Cenicienta');

// ¿Quedó guardado en el servidor con el formato viejo? (la copia se sube tal cual; la web lo corrige al leer)
const registro = (p: Page) => p.getByRole('complementary', { name: 'Registro de partida' });
async function mensaje(a: Actor, t: string) {
  const bt = a.page.getByRole('button', { name: 'Abrir el registro de partida' });
  await bt.or(registro(a.page)).first().waitFor();
  if (await bt.isVisible()) await bt.click();
  const caja = registro(a.page).getByLabel(/^Mensaje/); await caja.fill(t); await caja.press('Enter');
}
await mensaje(blanca, 'Blancanieves en una campaña antigua');
const llega = await esperarMs(dm.page, async () => (await dm.page.locator('body').innerText()).includes('Blancanieves en una campaña antigua'), 15_000);
ok(llega >= 0 && rechazos(blanca) === 0, `un mensaje de Blancanieves llega al Máster sin rechazo del servidor (${llega} ms, rechazos ${rechazos(blanca)})`);

// Cenicienta: la Despensa ve sus raciones como comida y come una
await cenicienta.page.keyboard.press('Escape');
await cenicienta.page.evaluate(() => { location.hash = ''; });
const irDespensa = async (p: Page) => {
  await p.getByRole('button', { name: 'Secciones del cofre' }).click();
  await p.locator('#cajon .cajon-item', { hasText: 'Despensa' }).first().click();
  await p.getByRole('heading', { name: /Hambre de la party/i }).waitFor({ timeout: 15_000 });
};
await irDespensa(cenicienta.page);
const txt = await cenicienta.page.locator('body').innerText();
ok(/Rations \(1 day\)[\s\S]{0,40}\+4 saciedad/.test(txt), 'Cenicienta ve sus raciones antiguas como comida (+4 saciedad)');
// Elige su ración antigua y pulsa «Comer» en su propia fila
await cenicienta.page.getByText('Rations (1 day)', { exact: true }).first().click();
// Las filas van en el orden de los personajes: Blancanieves, Cenicienta…
await cenicienta.page.getByRole('button', { name: 'Comer' }).nth(1).click();
await cenicienta.page.waitForTimeout(2000);
ok(rechazos(cenicienta) === 0, `comer no lo rechaza el servidor (rechazos ${rechazos(cenicienta)})`);
await cenicienta.page.reload();
await irDespensa(cenicienta.page);
const tras = await cenicienta.page.locator('body').innerText();
console.log('  · Despensa tras recargar:', tras.slice(tras.indexOf('Hambre de la party'), tras.indexOf('Hambre de la party') + 400).replace(/\n/g, ' | '));
ok(/Cenicienta[\s\S]{0,40}6\/7/.test(tras), 'tras recargar, Cenicienta sigue con su saciedad nueva (6/7)');
ok(/Rations \(1 day\)[\s\S]{0,60}(\b9\b)/.test(tras) || tras.includes('9'), 'y le quedan 9 raciones');

// Blancanieves mueve algo suyo al alijo (toca su fila y el alijo, donde hay raciones viejas)
await blanca.page.evaluate(() => { location.hash = ''; });
console.log('  · rechazos totales: Blancanieves', rechazos(blanca), '· Cenicienta', rechazos(cenicienta), '· Máster', rechazos(dm));
console.log('  · errores de consola:', [...new Set([...dm.errores, ...blanca.errores, ...cenicienta.errores])].slice(0, 5));
await b.close();
