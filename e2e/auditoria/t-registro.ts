// Lee las últimas entradas del registro que ve una persona (abre la pestaña Registro).
import { lanzar, cerrarActor, captura } from './arnes';
import { abrirEnMesa } from './t-comun';
const n = process.argv[2] ?? 'dm';
const b = await lanzar();
const a = await abrirEnMesa(b, [n]);
const p = a[n].page;
await p.locator('.hud-pestana', { hasText: /Registro/i }).first().click().catch(async () => { await p.keyboard.press('r'); });
await p.waitForTimeout(1500);
await captura(p, `registro-${n}`);
const t = await p.locator('#mesa-registro, [aria-label="Registro"], .registro, .reg-panel').first().innerText().catch(() => '');
console.log(t.split('\n').filter(Boolean).slice(-Number(process.argv[3] ?? 40)).join('\n'));
await cerrarActor(a[n]); await b.close();
