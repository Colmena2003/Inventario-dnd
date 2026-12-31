import { lanzar, cerrarActor, captura } from './arnes';
import { abrirEnMesa } from './t-comun';
const n = process.argv[2] ?? 'Ariel';
const b = await lanzar();
const a = await abrirEnMesa(b, [n]);
const p = a[n].page;
const bt = p.getByRole('button', { name: /Tirar iniciativa/ });
console.log('ve el botón:', await bt.isVisible());
if (await bt.isVisible()) {
  await bt.click();
  for (let i = 0; i < 12; i++) { await p.waitForTimeout(500); const t = await p.locator('[role=status], [role=alert]').allInnerTexts(); if (t.join('').trim()) console.log(i, 'avisos:', t.join(' | ').slice(0, 300)); }
}
await captura(p, `t5b-${n}`);
console.log('cinta:', (await p.locator('.ini-p').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))).join(' | '));
console.log('errores', a[n].errores);
await cerrarActor(a[n]); await b.close();
