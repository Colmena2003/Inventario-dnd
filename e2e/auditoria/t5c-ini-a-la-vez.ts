// Dos jugadoras tiran la iniciativa en el mismo instante: ¿entran las dos?
import { lanzar, cerrarActor } from './arnes';
import { abrirEnMesa } from './t-comun';
const quien = (process.argv[2] ?? 'Aurora,Bella').split(',');
const b = await lanzar();
const a = await abrirEnMesa(b, ['dm', ...quien]);
await Promise.all(quien.map((n) => a[n].page.getByRole('button', { name: /Tirar iniciativa/ }).click()));
await a.dm.page.waitForTimeout(12000);
for (const n of ['dm', ...quien]) console.log(n, (await a[n].page.locator('.ini-p').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))).join(' | '));
for (const n of quien) console.log(n, 'avisos', (await a[n].page.locator('[role=status], [role=alert]').allInnerTexts()).join(' | ').slice(0, 200), a[n].errores);
for (const x of Object.values(a)) await cerrarActor(x); await b.close();
