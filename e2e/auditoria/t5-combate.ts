// T5 · Combate: meter a todos en combate, iniciativa (las jugadoras la suya), empezar y mirar la cinta en cada pantalla.
import { lanzar, cerrarActor, captura } from './arnes';
import { abrirEnMesa, errores } from './t-comun';

const QUIEN = (process.env.QUIEN ?? 'dm,Blancanieves,Cenicienta,Ariel').split(',');
const b = await lanzar();
const a = await abrirEnMesa(b, QUIEN);
const dm = a.dm.page;
const log = (...x: unknown[]) => console.log('·', ...x);
const cinta = async (n: string) => (await a[n].page.locator('.ini-p').evaluateAll((els) => els.map((e) => `${e.classList.contains('turno') ? '▶' : ''}${e.getAttribute('aria-label')}`))).join(' | ');
const botones = async (n: string, re: RegExp) => (await a[n].page.getByRole('button').evaluateAll((els, src) => els.map((e) => e.getAttribute('aria-label') || (e as HTMLElement).innerText).filter((t) => t && new RegExp(src, 'i').test(t)), re.source));
const paso = process.argv[2] ?? 'a';

if (paso === 'a') {
  await dm.mouse.click(1700, 500);
  await dm.keyboard.press('Control+a');
  await dm.keyboard.press('c');
  await dm.waitForTimeout(2500);
  for (const n of QUIEN) { log(n, 'cinta:', await cinta(n)); log(n, 'botones ini:', (await botones(n, /iniciativa|Tirar|Empezar/)).join(' · ')); await captura(a[n].page, `t5-a-${n}`); }
}
if (paso === 'b') {
  // Las jugadoras tiran la suya si se lo ofrecen
  for (const n of QUIEN.slice(1)) {
    const p = a[n].page;
    const bt = p.getByRole('button', { name: /Tirar iniciativa/i }).first();
    log(n, 'ofrece tirar:', await bt.isVisible().catch(() => false));
    if (await bt.isVisible().catch(() => false)) { await bt.click(); await p.waitForTimeout(1500); }
  }
  await dm.waitForTimeout(2000);
  for (const n of QUIEN) { log(n, 'cinta:', await cinta(n)); log(n, 'botones:', (await botones(n, /iniciativa|Tirar|Empezar/)).join(' · ')); await captura(a[n].page, `t5-b-${n}`); }
}
if (paso === 'c') {
  // El Máster tira las criaturas mientras Bella tira la suya, a la vez; luego «Empezar»
  await dm.getByRole('button', { name: 'Tirar criaturas' }).click();
  await dm.waitForTimeout(300);
  log('menú tirar:', (await botones('dm', /^Tirar por|Tirar/)).join(' · '));
  await Promise.all([
    dm.getByRole('button', { name: /^Tirar por / }).first().click(),
    a.Bella.page.getByRole('button', { name: /Tirar iniciativa/ }).click(),
  ]);
  await dm.waitForTimeout(8000);
  for (const n of QUIEN) log(n, 'cinta:', await cinta(n));
  await dm.getByRole('button', { name: 'Empezar', exact: true }).click();
  await dm.waitForTimeout(2500);
  for (const n of QUIEN) { log(n, 'cinta:', await cinta(n)); await captura(a[n].page, `t5-c-${n}`); }
}
if (paso === 'ver') { await dm.waitForTimeout(3000); for (const n of QUIEN) log(n, 'cinta:', await cinta(n)); }
await errores(a);
for (const x of Object.values(a)) await cerrarActor(x);
await b.close();
