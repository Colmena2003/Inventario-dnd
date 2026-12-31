// ¿Por qué Ariel y Cenicienta (artífices de 2014) andan 10 pies? Se mira su ficha en el Cofre.
import { lanzar, cerrarActor, captura } from './arnes';
import { abrirEnMesa } from './t-comun';
const n = process.argv[2] ?? 'Ariel';
const b = await lanzar();
const a = await abrirEnMesa(b, [n]);
const p = a[n].page;
const mov = p.locator('.bm-mov, .bm-pies, [class*="pies"]').first();
await p.locator('.bm [class*="pies"], .bm-velocidad').first().hover().catch(() => {});
await p.waitForTimeout(800);
console.log('tooltip:', (await p.locator('[role=tooltip], .tip, .info-hud').allInnerTexts()).join(' | ').slice(0, 600));
await p.evaluate(() => { location.hash = ''; });
await p.waitForTimeout(3000);
const t = await p.locator('body').innerText();
const i = t.search(/Velocidad|VELOCIDAD/);
console.log(t.slice(Math.max(0, i - 200), i + 400));
await captura(p, `t9-${n}`);
void mov;
await cerrarActor(a[n]); await b.close();
