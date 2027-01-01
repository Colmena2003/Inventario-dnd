// Decisiones de la dueña tras la segunda vuelta (2027-01-01), comprobadas en la web con el Máster y dos jugadoras.
// Campaña «Prueba Ariel» (copia de princesas) con el escudo de Blancanieves en la mano del arma, como lo dejaba el creador:
//   - al abrir, la ficha de Blancanieves ya ataca con su arma (el escudo pasa solo a la otra mano);
//   - una tirada con «Para: Solo el DM» la ven Blancanieves y el Máster, y Cenicienta no.
//   AUD_SB=<puerto> AUD_WEB=<puerto> AUD_DATOS=<carpeta> npx tsx e2e/auditoria/decisiones-2.ts

import { execFileSync } from 'node:child_process';
import type { Page } from 'playwright';
import { abrirActor, esperarMs, lanzar, WEB, type Actor } from './arnes';

const ok = (c: boolean, q: string) => console.log(c ? '  ✔' : '  ✘', q);
const copia = JSON.parse(execFileSync('npx', ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20 }));
const e = copia.estado;
e.party.nombre = 'Prueba Ariel';
// El escudo en la mano del arma y la espada en la otra (lo que hacía el creador con «Shield, Mace»)
for (const o of e.objetos) {
  if (o.propietario?.id !== 'aldric' || o.equipadoEn?.ranura !== 'cuerpoACuerpo') continue;
  o.equipadoEn = { ranura: 'cuerpoACuerpo', indice: o.tipo === 'escudo' ? 0 : 1 };
}

const b = await lanzar();
const nuevo = async (n: string) => {
  const a = await abrirActor(b, `decisiones-${n}-${Date.now()}`);
  await a.ctx.addInitScript(() => { try { sessionStorage.setItem('cofre:intro-vista', '1'); localStorage.setItem('cofre:dados-ritmo', 'sin'); } catch { /* */ } });
  a.page.on('dialog', (d) => { void d.accept(); });
  return a;
};

const dm = await nuevo('dm');
await dm.page.goto(WEB + '/');
const elegir = dm.page.waitForEvent('filechooser');
await dm.page.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
await (await elegir).setFiles({ name: 'ariel.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(copia)) });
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

// 1. La ficha de Blancanieves ataca con la espada
await blanca.page.keyboard.press('2');
await blanca.page.waitForTimeout(1500);
const ficha = await blanca.page.locator('body').innerText();
const i = ficha.indexOf('Cuerpo a cuerpo');
console.log('  · ficha:', ficha.slice(i, i + 100).replace(/\n/g, ' · '));
ok(i >= 0 && !/^Cuerpo a cuerpo\s*[·\n ]*—/.test(ficha.slice(i)), 'Blancanieves tiene ataque cuerpo a cuerpo con el escudo movido solo');
await blanca.page.keyboard.press('Escape');

// 2. Tirada privada para el DM
const registro = (p: Page) => p.getByRole('complementary', { name: 'Registro de partida' });
async function abrirRegistro(a: Actor) {
  const bt = a.page.getByRole('button', { name: 'Abrir el registro de partida' });
  await bt.or(registro(a.page)).first().waitFor();
  if (await bt.isVisible()) await bt.click();
}
for (const a of [dm, blanca, cenicienta]) await abrirRegistro(a);
await registro(blanca.page).getByLabel('A quién va el mensaje o la tirada').selectOption({ label: 'Solo el DM (privado)' });
const caja = registro(blanca.page).getByLabel(/^Mensaje/);
await caja.fill('/r 1d20+7 Sigilo a escondidas'); await caja.press('Enter');
const llega = await esperarMs(dm.page, async () => (await registro(dm.page).innerText()).includes('Sigilo a escondidas'), 15_000);
ok(llega >= 0, `el Máster ve la tirada privada (${llega} ms)`);
ok((await registro(blanca.page).innerText()).includes('Sigilo a escondidas'), 'Blancanieves ve su tirada');
// Un mensaje público después: cuando le llegue a Cenicienta, la privada ya habría llegado si fuera a llegar
await registro(blanca.page).getByLabel('A quién va el mensaje o la tirada').selectOption({ index: 0 });
await caja.fill('Ya está'); await caja.press('Enter');
await esperarMs(cenicienta.page, async () => (await registro(cenicienta.page).innerText()).includes('Ya está'), 15_000);
ok(!(await registro(cenicienta.page).innerText()).includes('Sigilo a escondidas'), 'Cenicienta no ve la tirada privada');
const txtDm = await registro(dm.page).innerText();
ok(/Privada · para DM/.test(txtDm), 'la tarjeta del Máster dice «Privada · para DM»');
await dm.page.screenshot({ path: `${process.env.AUD_DATOS}/decisiones-dm.png` });
await cenicienta.page.screenshot({ path: `${process.env.AUD_DATOS}/decisiones-cenicienta.png` });

console.log('  · errores de consola:', [...new Set([...dm.errores, ...blanca.errores, ...cenicienta.errores])].filter((x) => !x.includes('401')).slice(0, 5));
await b.close();
